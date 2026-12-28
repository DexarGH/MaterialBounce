<script lang="ts">
    import {onMount} from "svelte";
    import {getClientInfo, getCurrentServer, getSession} from "../../../integration/rest";
    import type {CurrentServer, Session} from "../../../integration/types";
    import type {FpsChangeEvent, SessionEvent} from "../../../integration/events";
    import {listen} from "../../../integration/ws";
    import type {HudGameInfoSettings} from "../components";

    export let settings: { [name: string]: any } = {};

    const FPS_REEL_DIGITS = "0123456789".repeat(3).split("");
    const FPS_REEL_HEIGHT = 14;
    const FPS_REEL_BASE_INDEX = 20;
    const FPS_REEL_OVERSHOOT = 3;
    const FPS_REEL_DURATION = 720;

    interface FpsReelParameter {
        char: string;
        spin: number;
    }

    let session: Session | null = null;
    let server: CurrentServer | null = null;
    let elapsedSeconds = 0;
    let connectedAt = Date.now();
    let serverKey = "";
    let loadingServer = false;
    let fps: number | null = null;
    let pendingFps: number | null = null;
    let failedAvatar: string | null = null;

    $: username = session?.username || "Player";
    $: avatar = session?.avatar || "img/steve.png";
    $: avatarFailed = failedAvatar === avatar;
    $: serverName = server?.name?.trim() || server?.address || server?.ip || "Singleplayer";
    $: online = server?.players?.online;
    $: tps = typeof server?.tps === "number" && Number.isFinite(server.tps) ? server.tps : null;
    $: duration = formatDuration(elapsedSeconds);
    $: cSettings = settings as HudGameInfoSettings;
    $: showPlayer = cSettings?.showPlayer !== false;
    $: showServer = cSettings?.showServer !== false;
    $: showDuration = cSettings?.showDuration !== false;
    $: showTps = cSettings?.showTps !== false;
    $: showFps = cSettings?.showFps !== false;
    $: showOnline = cSettings?.showOnline !== false;
    $: fpsChars = getFpsChars(fps);

    function normalizeFps(value: unknown): number | null {
        return typeof value === "number" && Number.isFinite(value) ? Math.max(0, Math.round(value)) : null;
    }

    function getFpsChars(value: number | null): { key: number; char: string }[] {
        const chars = value !== null ? String(value).split("") : ["-", "-"];
        const lastIndex = chars.length - 1;

        return chars.map((char, index) => ({key: lastIndex - index, char}));
    }

    function queueFps(value: unknown) {
        const nextFps = normalizeFps(value);

        if (nextFps === null) return;

        if (fps === null) {
            fps = nextFps;
            pendingFps = null;
        } else {
            pendingFps = nextFps;
        }
    }

    function setReelOffset(node: HTMLElement, index: number) {
        node.style.transform = `translate3d(0, ${-index * FPS_REEL_HEIGHT}px, 0)`;
    }

    function fpsReel(node: HTMLElement, parameter: FpsReelParameter) {
        let currentDigit = Number(parameter.char);
        let currentIndex = FPS_REEL_BASE_INDEX + currentDigit;
        let lastSpin = parameter.spin;
        let animation: Animation | null = null;

        setReelOffset(node, currentIndex);

        return {
            update(next: FpsReelParameter) {
                if (next.spin === lastSpin) return;
                lastSpin = next.spin;

                const nextDigit = Number(next.char);

                if (!Number.isInteger(nextDigit) || nextDigit < 0 || nextDigit > 9) return;

                animation?.cancel();

                const steps = 10 + ((currentDigit - nextDigit + 10) % 10);
                const targetIndex = currentIndex - steps;
                const startOffset = -currentIndex * FPS_REEL_HEIGHT;
                const targetOffset = -targetIndex * FPS_REEL_HEIGHT;
                const overshootOffset = targetOffset + FPS_REEL_OVERSHOOT;

                animation = node.animate([
                    {
                        transform: `translate3d(0, ${startOffset}px, 0)`,
                        offset: 0,
                        easing: "cubic-bezier(0.22, 0.61, 0.36, 1)"
                    },
                    {
                        transform: `translate3d(0, ${overshootOffset}px, 0)`,
                        offset: 0.8,
                        easing: "cubic-bezier(0.4, 0, 0.2, 1)"
                    },
                    {
                        transform: `translate3d(0, ${targetOffset}px, 0)`,
                        offset: 1
                    }
                ], {
                    duration: FPS_REEL_DURATION,
                    fill: "forwards"
                });

                animation.onfinish = () => {
                    currentDigit = nextDigit;
                    currentIndex = FPS_REEL_BASE_INDEX + nextDigit;
                    setReelOffset(node, currentIndex);
                    animation?.cancel();
                    animation = null;
                };
            },
            destroy() {
                animation?.cancel();
            }
        };
    }

    function formatDuration(totalSeconds: number): string {
        if (totalSeconds < 60) {
            return `${totalSeconds}s`;
        }

        const minutes = Math.floor(totalSeconds / 60);

        if (minutes < 60) {
            return `${minutes} min`;
        }

        const hours = Math.floor(minutes / 60);

        if (hours < 24) {
            return `${hours}h ${minutes % 60}m`;
        }

        return `${Math.floor(hours / 24)}d ${hours % 24}h`;
    }

    async function refreshSession() {
        try {
            session = await getSession();
        } catch {
            // Keep the last known session if the endpoint is temporarily unavailable.
        }
    }

    async function refreshClientInfo() {
        try {
            queueFps((await getClientInfo()).fps);
        } catch {
            // Keep the last known FPS if the endpoint is temporarily unavailable.
        }
    }

    async function refreshServer() {
        if (loadingServer) return;
        loadingServer = true;

        try {
            const nextServer = await getCurrentServer();
            const nextKey = nextServer
                ? (nextServer.address ?? nextServer.ip ?? nextServer.name ?? "server")
                : "";

            if (nextKey !== serverKey) {
                serverKey = nextKey;
                connectedAt = Date.now();
                elapsedSeconds = 0;
            }

            server = nextServer;
        } catch {
            // Keep the last known server state while the client is switching worlds.
        } finally {
            loadingServer = false;
        }
    }

    onMount(() => {
        void refreshSession();
        void refreshClientInfo();
        void refreshServer();

        const interval = window.setInterval(() => {
            if (pendingFps !== null) {
                fps = pendingFps;
                pendingFps = null;
            }

            elapsedSeconds = Math.floor((Date.now() - connectedAt) / 1000);
            void refreshServer();
        }, 1000);

        return () => window.clearInterval(interval);
    });

    listen("session", (event: SessionEvent) => {
        if (event.session) {
            session = event.session;
        } else {
            void refreshSession();
        }
    });

    listen("fps", (event: FpsChangeEvent) => {
        queueFps(event.fps);
    });

    listen("disconnect", () => {
        server = null;
        serverKey = "";
        connectedAt = Date.now();
        elapsedSeconds = 0;
    });
</script>

{#if showPlayer || showServer || showDuration || showTps || showFps || showOnline}
    <div class="game-info">
        {#if showPlayer}
            <div class="segment player" class:no-avatar={avatarFailed}>
                {#if !avatarFailed}
                    <img class="avatar" src={avatar} alt="" draggable="false"
                         on:error={() => (failedAvatar = avatar)}/>
                {/if}
                <span class="username">{username}</span>
            </div>
        {/if}

        {#if showServer}
            <div class="segment server">
                <svg class="icon" viewBox="0 0 24 24" aria-hidden="true">
                    <path d="M4 5.5A2.5 2.5 0 0 1 6.5 3h11A2.5 2.5 0 0 1 20 5.5v13a2.5 2.5 0 0 1-2.5 2.5h-11A2.5 2.5 0 0 1 4 18.5v-13Zm2.5-.9a.9.9 0 0 0-.9.9v13a.9.9 0 0 0 .9.9h11a.9.9 0 0 0 .9-.9v-13a.9.9 0 0 0-.9-.9h-11Z"/>
                    <path d="M8 7.25a1 1 0 1 1 0 2 1 1 0 0 1 0-2Zm0 3.75a1 1 0 1 1 0 2 1 1 0 0 1 0-2Zm0 3.75a1 1 0 1 1 0 2 1 1 0 0 1 0-2Zm3.25-6.5h5a.9.9 0 0 1 0 1.8h-5a.9.9 0 0 1 0-1.8Zm0 3.75h5a.9.9 0 0 1 0 1.8h-5a.9.9 0 0 1 0-1.8Zm0 3.75h3a.9.9 0 0 1 0 1.8h-3a.9.9 0 0 1 0-1.8Z"/>
                </svg>
                <span class="value server-name">{serverName}</span>
            </div>
        {/if}

        {#if showDuration}
            <div class="segment">
                <svg class="icon" viewBox="0 0 24 24" aria-hidden="true">
                    <path d="M12 3.5a8.5 8.5 0 1 0 0 17 8.5 8.5 0 0 0 0-17Zm0 1.8a6.7 6.7 0 1 1 0 13.4 6.7 6.7 0 0 1 0-13.4Zm0 2.2a.9.9 0 0 1 .9.9v4.03l2.6 1.55a.9.9 0 0 1-.92 1.55l-3.04-1.82a.9.9 0 0 1-.44-.77V8.4a.9.9 0 0 1 .9-.9Z"/>
                </svg>
                <span class="value">{duration}</span>
            </div>
        {/if}

        {#if showTps}
            <div class="segment">
                <svg class="icon" viewBox="0 0 24 24" aria-hidden="true">
                    <path d="M12 4.5a7.5 7.5 0 0 0-7.35 6.02.9.9 0 1 1-1.77-.34A9.3 9.3 0 0 1 12 2.7a9.3 9.3 0 0 1 9.12 7.48.9.9 0 1 1-1.77.34A7.5 7.5 0 0 0 12 4.5Z"/>
                    <path d="M12 8.5a3.5 3.5 0 0 0-3.43 2.8.9.9 0 1 1-1.77-.34A5.3 5.3 0 0 1 12 6.7a5.3 5.3 0 0 1 5.2 4.26.9.9 0 0 1-1.77.34A3.5 3.5 0 0 0 12 8.5Zm0 4a1.5 1.5 0 1 0 0 3 1.5 1.5 0 0 0 0-3Zm0 4.8a1.5 1.5 0 1 0 0 3 1.5 1.5 0 0 0 0-3Z"/>
                </svg>
                <span class="value value-accent">{tps !== null ? `${tps.toFixed(1)} TPS` : "-- TPS"}</span>
            </div>
        {/if}

        {#if showFps}
            <div class="segment">
                <svg class="icon" viewBox="0 0 24 24" aria-hidden="true">
                    <path d="M4 5.5A2.5 2.5 0 0 1 6.5 3h11A2.5 2.5 0 0 1 20 5.5v8a2.5 2.5 0 0 1-2.5 2.5h-11A2.5 2.5 0 0 1 4 13.5v-8Zm2.5-.7a.7.7 0 0 0-.7.7v8a.7.7 0 0 0 .7.7h11a.7.7 0 0 0 .7-.7v-8a.7.7 0 0 0-.7-.7h-11Z"/>
                    <path d="M9 17.5a.9.9 0 0 1 .9-.9h4.2a.9.9 0 1 1 0 1.8h-4.2a.9.9 0 0 1-.9-.9Z"/>
                </svg>
                <span class="value fps-value" aria-label={fps !== null ? `${fps} FPS` : "-- FPS"}>
                    <span class="fps-digits" aria-hidden="true">
                        {#each fpsChars as column (column.key)}
                            <span class="fps-digit">
                                {#if column.char === "-"}
                                    <span class="fps-glyph">{column.char}</span>
                                {:else}
                                    <span class="fps-reel" use:fpsReel={{char: column.char, spin: fps ?? 0}}>
                                        {#each FPS_REEL_DIGITS as digit, index (index)}
                                            <span class="fps-cell">{digit}</span>
                                        {/each}
                                    </span>
                                {/if}
                            </span>
                        {/each}
                    </span>
                    <span class="fps-unit" aria-hidden="true">FPS</span>
                </span>
            </div>
        {/if}

        {#if showOnline}
            <div class="segment">
                <svg class="icon" viewBox="0 0 24 24" aria-hidden="true">
                    <path d="M9 11.5a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7Zm0 1.8c-3.2 0-6 1.72-6 4.3 0 .94.76 1.7 1.7 1.7h8.6c.94 0 1.7-.76 1.7-1.7 0-2.58-2.8-4.3-6-4.3Zm7.3-1.45a2.8 2.8 0 1 0 0-5.6.9.9 0 0 1 0-1.8 4.6 4.6 0 0 1 0 9.2.9.9 0 0 1 0-1.8Zm1.35 2.77c1.97.67 3.35 2.1 3.35 4.12 0 .94-.76 1.7-1.7 1.7h-2.3a.9.9 0 0 1 0-1.8h2.16c.03-1.13-.62-1.95-2.04-2.43a.9.9 0 0 1 .53-1.72Z"/>
                </svg>
                <span class="value">{online !== undefined ? `${online} online` : "-- online"}</span>
            </div>
        {/if}
    </div>
{/if}

<style lang="scss">
    .game-info {
        display: flex;
        align-items: center;
        height: 36px;
        padding: 0 12px 0 5px;
        border: 1px solid color-mix(in srgb, var(--md-outline) 42%, transparent);
        border-radius: 999px;
        background-color: color-mix(in srgb, var(--md-surface-container-high) 92%, transparent);
        box-shadow:
            var(--md-elevation-2),
            inset 0 1px 0 color-mix(in srgb, var(--md-on-surface) 10%, transparent);
        color: var(--md-on-surface);
        font-family: inherit;
        font-size: 12px;
        font-weight: 500;
        line-height: 1;
        white-space: nowrap;
        user-select: none;
    }

    .segment {
        position: relative;
        display: flex;
        align-items: center;
        gap: 5px;
        min-width: 0;
        padding: 0 9px;
    }

    .segment + .segment::before {
        position: absolute;
        top: 50%;
        left: 0;
        width: 1px;
        height: 15px;
        content: "";
        background-color: color-mix(in srgb, var(--md-outline) 38%, transparent);
        transform: translateY(-50%);
    }

    .player {
        gap: 7px;
        padding-left: 0;
    }

    .player.no-avatar {
        padding-left: 9px;
    }

    .avatar {
        width: 26px;
        height: 26px;
        flex: 0 0 26px;
        border: 1px solid color-mix(in srgb, var(--md-primary) 55%, transparent);
        border-radius: 50%;
        background-color: var(--md-surface-container-highest);
        object-fit: cover;
    }

    .username {
        max-width: 150px;
        overflow: hidden;
        color: var(--md-on-surface);
        font-weight: 600;
        text-overflow: ellipsis;
    }

    .server-name {
        max-width: 150px;
        overflow: hidden;
        color: var(--md-on-surface-variant);
        text-overflow: ellipsis;
    }

    .value {
        color: var(--md-on-surface);
    }

    .fps-value {
        display: inline-flex;
        align-items: center;
        gap: 3px;
        font-variant-numeric: tabular-nums;
    }

    .fps-digits {
        display: inline-flex;
        align-items: center;
        height: 14px;
        overflow: hidden;
    }

    .fps-digit {
        position: relative;
        display: block;
        width: 1ch;
        height: 14px;
        overflow: hidden;
    }

    .fps-reel {
        display: flex;
        flex-direction: column;
        will-change: transform;
    }

    .fps-glyph,
    .fps-cell {
        display: block;
        height: 14px;
        line-height: 14px;
        text-align: center;
    }

    .value-accent {
        color: var(--md-primary);
        font-weight: 600;
    }

    .icon {
        width: 14px;
        height: 14px;
        flex: 0 0 14px;
        fill: currentColor;
        color: var(--md-primary);
        opacity: 0.9;
    }
</style>
