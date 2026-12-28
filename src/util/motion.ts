function spring(t: number): number {
    if (t <= 0) return 0;
    if (t >= 1) return 1;
    const zeta = .82;
    const w = 12;
    const wd = w * Math.sqrt(1 - zeta * zeta);
    return 1 - Math.exp(-zeta * w * t) * (Math.cos(wd * t) + (zeta * w / wd) * Math.sin(wd * t));
}

export interface PopParams {
    x?: number;
    y?: number;
    from?: number;
    duration?: number;
    delay?: number;
}

export function pop(node: Element, {x = 0, y = 0, from = .94, duration = 420, delay = 0}: PopParams = {}) {
    const existing = getComputedStyle(node).transform;
    const base = existing === "none" ? "" : existing;

    return {
        delay,
        duration,
        easing: spring,
        css: (t: number, u: number) =>
            `transform: ${base} translate(${u * x}px, ${u * y}px) scale(${from + (1 - from) * t});` +
            `opacity: ${Math.min(1, t * 1.8)}`
    };
}

export function popOut(node: Element, {x = 0, y = 0, from = .94, duration = 220, delay = 0}: PopParams = {}) {
    const existing = getComputedStyle(node).transform;
    const base = existing === "none" ? "" : existing;

    return {
        delay,
        duration,
        easing: (t: number) => 1 - (1 - t) * (1 - t),
        css: (t: number, u: number) =>
            `transform: ${base} translate(${u * x}px, ${u * y}px) scale(${from + (1 - from) * t});` +
            `opacity: ${t}`
    };
}

export function slide(node: Element, {x = 0, y = 0, duration = 320, delay = 0}: PopParams = {}) {
    return {
        delay,
        duration,
        easing: (t: number) => 1 - Math.pow(1 - t, 3),
        css: (t: number, u: number) =>
            `transform: translate(${u * x}px, ${u * y}px);` +
            `opacity: ${Math.min(1, t * 1.8)}`
    };
}

export function slideOut(node: Element, {x = 0, y = 0, duration = 200, delay = 0}: PopParams = {}) {
    return {
        delay,
        duration,
        easing: (t: number) => 1 - (1 - t) * (1 - t),
        css: (t: number, u: number) =>
            `transform: translate(${u * x}px, ${u * y}px);` +
            `opacity: ${t}`
    };
}

export interface TabParams {
    dir?: () => number;
    distance?: number;
    duration?: number;
    delay?: number;
}

export function tabIn(node: Element, {dir = () => 1, distance = 28, duration = 300, delay = 0}: TabParams = {}) {
    return {
        delay,
        duration,
        easing: (t: number) => 1 - Math.pow(1 - t, 3),
        css: (t: number, u: number) =>
            `transform: translate(${u * distance * dir()}px, 0);` +
            `opacity: ${Math.min(1, t * 1.6)}`
    };
}

export function tabOut(node: Element, {dir = () => 1, distance = 20, duration = 180, delay = 0}: TabParams = {}) {
    return {
        delay,
        duration,
        easing: (t: number) => t * t,
        css: (t: number, u: number) =>
            `transform: translate(${-u * distance * dir()}px, 0);` +
            `opacity: ${t}`
    };
}

export interface FadeParams {
    duration?: number;
    delay?: number;
}

export function fadeIn(_node: Element, {duration = 340, delay = 0}: FadeParams = {}) {
    return {
        delay,
        duration,
        easing: (t: number) => 1 - Math.pow(1 - t, 3),
        css: (t: number) => `opacity: ${t}`
    };
}

export function fadeOut(_node: Element, {duration = 200, delay = 0}: FadeParams = {}) {
    return {
        delay,
        duration,
        easing: (t: number) => t * t,
        css: (t: number) => `opacity: ${t}`
    };
}

export type ClickGuiPhase = "closed" | "opening" | "open" | "closing";
export type ClickGuiView = "modules" | "hud-editor" | "settings" | "marketplace";

interface ClickGuiPreset {
    x?: number;
    y?: number;
    scale?: number;
    duration?: number;
    delay?: number;
}

const clickGuiOpenPresets: Record<ClickGuiView, ClickGuiPreset> = {
    modules: {x: -26, duration: 340, delay: 50},
    "hud-editor": {scale: .975, duration: 360, delay: 50},
    settings: {x: 26, duration: 340, delay: 50},
    marketplace: {y: 20, duration: 340, delay: 50}
};

const clickGuiClosePresets: Record<ClickGuiView, ClickGuiPreset> = {
    modules: {x: -18, duration: 180},
    "hud-editor": {scale: .985, duration: 180},
    settings: {x: 18, duration: 180},
    marketplace: {y: 14, duration: 180}
};

export interface ClickGuiPanelParams {
    phase?: () => ClickGuiPhase;
    view?: () => ClickGuiView;
    dir?: () => number;
    tabDistance?: number;
    tabDuration?: number;
}

export function clickGuiPanelIn(
    node: Element,
    {
        phase = () => "opening",
        view = () => "modules",
        dir = () => 1,
        tabDistance = 26,
        tabDuration = 300
    }: ClickGuiPanelParams = {}
) {
    if (phase() !== "opening") {
        return tabIn(node, {dir, distance: tabDistance, duration: tabDuration});
    }

    const preset = clickGuiOpenPresets[view()] ?? clickGuiOpenPresets.modules;
    const x = preset.x ?? 0;
    const y = preset.y ?? 0;
    const fromScale = preset.scale ?? 1;

    return {
        delay: preset.delay ?? 0,
        duration: preset.duration ?? 340,
        easing: (t: number) => 1 - Math.pow(1 - t, 3),
        css: (t: number, u: number) =>
            `transform: translate(${u * x}px, ${u * y}px) scale(${fromScale + (1 - fromScale) * t});` +
            `opacity: ${Math.min(1, t * 1.8)}`
    };
}

export function clickGuiPanelOut(
    node: Element,
    {
        phase = () => "closing",
        view = () => "modules",
        dir = () => 1,
        tabDistance = 18,
        tabDuration = 170
    }: ClickGuiPanelParams = {}
) {
    if (phase() !== "closing") {
        return tabOut(node, {dir, distance: tabDistance, duration: tabDuration});
    }

    const preset = clickGuiClosePresets[view()] ?? clickGuiClosePresets.modules;
    const x = preset.x ?? 0;
    const y = preset.y ?? 0;
    const fromScale = preset.scale ?? 1;

    return {
        delay: preset.delay ?? 0,
        duration: preset.duration ?? 180,
        easing: (t: number) => t * t,
        css: (t: number, u: number) =>
            `transform: translate(${u * x}px, ${u * y}px) scale(${fromScale + (1 - fromScale) * t});` +
            `opacity: ${t}`
    };
}

export interface ClickGuiSurfaceParams {
    phase?: () => ClickGuiPhase;
    dir?: () => number;
}

export function clickGuiSurfaceIn(node: Element, {phase = () => "opening", dir = () => 1}: ClickGuiSurfaceParams = {}) {
    if (phase() !== "opening") {
        return tabIn(node, {dir, distance: 32, duration: 340});
    }

    return pop(node, {y: 22, from: .94, duration: 440});
}

export function clickGuiSurfaceOut(node: Element, {phase = () => "closing", dir = () => 1}: ClickGuiSurfaceParams = {}) {
    if (phase() !== "closing") {
        return tabOut(node, {dir, distance: 24, duration: 200});
    }

    return popOut(node, {y: 14, from: .95, duration: 220});
}
