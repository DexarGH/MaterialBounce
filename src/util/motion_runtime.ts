import {writable} from "svelte/store";

export type MotionPacingStatus = "measuring" | "stable" | "capped" | "unsupported";

export interface MotionRuntimeState {
    status: MotionPacingStatus;
    refreshRate: number | null;
    measuredFps: number | null;
    targetFps: number;
    cappedAt60: boolean;
    droppedRatio: number;
    jitter: number;
    sampleCount: number;
}

const COMMON_REFRESH_RATES = [30, 48, 50, 60, 72, 75, 90, 100, 120, 144, 165, 180, 200, 240, 300, 360];
const SAMPLE_FRAMES = 90;
const MAX_SAMPLE_MS = 2800;
const REMEASURE_INTERVAL_MS = 20000;
const CAP_FPS = 60;
const MIN_STABLE_FPS = 45;
const MAX_DROPPED_RATIO = 0.12;
const MAX_JITTER = 0.12;

export const motionRuntime = writable<MotionRuntimeState>({
    status: "measuring",
    refreshRate: null,
    measuredFps: null,
    targetFps: CAP_FPS,
    cappedAt60: false,
    droppedRatio: 0,
    jitter: 0,
    sampleCount: 0
});

const nativeRequestFrame = window.requestAnimationFrame.bind(window);
const nativeCancelFrame = window.cancelAnimationFrame.bind(window);

interface PendingFrame {
    id: number;
    nativeId: number | null;
    cancelled: boolean;
    callback: FrameRequestCallback;
}

const pendingFrames = new Map<number, PendingFrame>();
let nextFrameId = 1;
let capped = false;
let nextAllowedFrameTime = 0;
const capFrameDuration = 1000 / CAP_FPS;

function schedulePendingFrame(entry: PendingFrame) {
    if (entry.cancelled) {
        return;
    }

    entry.nativeId = nativeRequestFrame((now) => {
        entry.nativeId = null;

        if (entry.cancelled) {
            return;
        }

        if (!capped) {
            pendingFrames.delete(entry.id);
            entry.callback(now);
            return;
        }

        if (now + 0.5 >= nextAllowedFrameTime) {
            pendingFrames.delete(entry.id);
            nextAllowedFrameTime += capFrameDuration;
            if (nextAllowedFrameTime < now) {
                nextAllowedFrameTime = now + capFrameDuration;
            }
            entry.callback(now);
        } else {
            schedulePendingFrame(entry);
        }
    });
}

function pacedRequestFrame(callback: FrameRequestCallback): number {
    const entry: PendingFrame = {
        id: nextFrameId++,
        nativeId: null,
        cancelled: false,
        callback
    };
    pendingFrames.set(entry.id, entry);
    schedulePendingFrame(entry);
    return entry.id;
}

function pacedCancelFrame(id: number) {
    const entry = pendingFrames.get(id);
    if (!entry) {
        return;
    }

    entry.cancelled = true;
    pendingFrames.delete(id);
    if (entry.nativeId !== null) {
        nativeCancelFrame(entry.nativeId);
    }
}

let framePacingPatched = false;

function setCappedFramePacing(shouldCap: boolean) {
    if (capped === shouldCap) {
        return;
    }

    capped = shouldCap;
    nextAllowedFrameTime = 0;

    if (capped && !framePacingPatched) {
        window.requestAnimationFrame = pacedRequestFrame;
        window.cancelAnimationFrame = pacedCancelFrame;
        framePacingPatched = true;
    }

    if (!capped) {
        document.documentElement.dataset.motionPacing = "display";
    } else {
        document.documentElement.dataset.motionPacing = "capped";
    }
}

function snapRefreshRate(rate: number): number {
    for (const common of COMMON_REFRESH_RATES) {
        if (Math.abs(rate - common) <= 2.5) {
            return common;
        }
    }
    return Math.max(1, Math.round(rate));
}

function median(values: number[]): number {
    const sorted = [...values].sort((a, b) => a - b);
    return sorted[Math.floor(sorted.length / 2)];
}

function publishState(state: MotionRuntimeState) {
    motionRuntime.set(state);
    document.documentElement.style.setProperty("--motion-target-fps", String(state.targetFps));
    document.documentElement.dataset.motionPacing = state.cappedAt60 ? "capped" : "display";
}

function startSampling(silent: boolean): Promise<MotionRuntimeState | null> {
    return new Promise((resolve) => {
        if (document.hidden) {
            resolve(null);
            return;
        }

        if (!silent) {
            motionRuntime.update(state => ({...state, status: "measuring"}));
        }

        let firstTimestamp = 0;
        let previousTimestamp = 0;
        let frameCount = 0;
        let frameId = 0;
        let finished = false;
        let intervals: number[] = [];

        const finish = (result: MotionRuntimeState | null) => {
            if (finished) {
                return;
            }
            finished = true;
            if (frameId) {
                nativeCancelFrame(frameId);
            }
            resolve(result);
        };

        const tick = (now: number) => {
            if (finished) {
                return;
            }

            if (firstTimestamp === 0) {
                firstTimestamp = now;
            }

            if (previousTimestamp !== 0) {
                const interval = now - previousTimestamp;
                if (interval > 0 && interval < 260) {
                    intervals.push(interval);
                } else if (interval >= 260) {
                    // A suspension or long stall must not look like a monitor refresh interval.
                    intervals = [];
                    firstTimestamp = now;
                }
            }

            previousTimestamp = now;
            frameCount++;

            if (intervals.length >= SAMPLE_FRAMES || now - firstTimestamp >= MAX_SAMPLE_MS) {
                if (intervals.length < 12) {
                    finish(null);
                    return;
                }

                const medianInterval = median(intervals);
                const measuredFps = 1000 / medianInterval;
                const absDeviations = intervals.map(interval => Math.abs(interval - medianInterval));
                const jitter = median(absDeviations) / medianInterval;
                const droppedCount = intervals.filter(interval => interval > medianInterval * 1.45).length;
                const droppedRatio = droppedCount / intervals.length;
                const stable = measuredFps >= MIN_STABLE_FPS
                    && droppedRatio <= MAX_DROPPED_RATIO
                    && jitter <= MAX_JITTER;
                const refreshRate = snapRefreshRate(measuredFps);
                const targetFps = stable ? refreshRate : CAP_FPS;

                finish({
                    status: stable ? "stable" : "capped",
                    refreshRate,
                    measuredFps: Math.round(measuredFps * 10) / 10,
                    targetFps,
                    cappedAt60: !stable,
                    droppedRatio,
                    jitter,
                    sampleCount: intervals.length
                });
                return;
            }

            frameId = nativeRequestFrame(tick);
        };

        frameId = nativeRequestFrame(tick);
    });
}

let started = false;
let sampling = false;
let initialTimeout: ReturnType<typeof setTimeout> | null = null;
let periodicInterval: ReturnType<typeof setInterval> | null = null;
let visibilityTimeout: ReturnType<typeof setTimeout> | null = null;

async function runMeasurement(silent: boolean) {
    if (sampling || !started) {
        return;
    }

    sampling = true;
    try {
        const result = await startSampling(silent);
        if (result && started) {
            setCappedFramePacing(result.cappedAt60);
            publishState(result);
        }
    } finally {
        sampling = false;
    }
}

function scheduleRemeasure(silent: boolean, delay = 450) {
    if (visibilityTimeout !== null) {
        clearTimeout(visibilityTimeout);
    }
    visibilityTimeout = setTimeout(() => {
        visibilityTimeout = null;
        void runMeasurement(silent);
    }, delay);
}

function handleVisibilityChange() {
    if (document.hidden) {
        return;
    }
    scheduleRemeasure(false);
}

function handleWindowFocus() {
    if (document.hidden) {
        return;
    }
    scheduleRemeasure(initialTimeout !== null);
}

export function startMotionRuntime() {
    if (started) {
        return;
    }

    if (
        typeof window === "undefined"
        || typeof window.requestAnimationFrame !== "function"
        || typeof document === "undefined"
    ) {
        publishState({
            status: "unsupported",
            refreshRate: null,
            measuredFps: null,
            targetFps: 0,
            cappedAt60: false,
            droppedRatio: 0,
            jitter: 0,
            sampleCount: 0
        });
        return;
    }

    started = true;
    document.addEventListener("visibilitychange", handleVisibilityChange);
    window.addEventListener("focus", handleWindowFocus);

    initialTimeout = setTimeout(() => {
        initialTimeout = null;
        void runMeasurement(false);
    }, 900);

    periodicInterval = setInterval(() => {
        void runMeasurement(true);
    }, REMEASURE_INTERVAL_MS);
}

export function stopMotionRuntime() {
    if (!started) {
        return;
    }
    started = false;
    document.removeEventListener("visibilitychange", handleVisibilityChange);
    window.removeEventListener("focus", handleWindowFocus);
    if (initialTimeout !== null) {
        clearTimeout(initialTimeout);
        initialTimeout = null;
    }
    if (periodicInterval !== null) {
        clearInterval(periodicInterval);
        periodicInterval = null;
    }
    if (visibilityTimeout !== null) {
        clearTimeout(visibilityTimeout);
        visibilityTimeout = null;
    }
    setCappedFramePacing(false);
}
