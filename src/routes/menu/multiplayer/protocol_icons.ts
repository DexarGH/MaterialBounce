import type {Protocol} from "../../../integration/types";

export const AUTO_DETECT_NAME = "version_title.viafabricplus.auto_detect";
export const AUTO_DETECT_VERSION = -2;
export const AUTO_DETECT_LABEL = "Auto Detect";
export const AUTO_DETECT_HINT = "1.7+ servers";
export const AUTO_DETECT_PROTOCOL: Protocol = {
    name: AUTO_DETECT_NAME,
    version: AUTO_DETECT_VERSION
};

export const protocolIcons: Record<string, string> = {
    [AUTO_DETECT_NAME]: "protocol-icons/auto.png",
    "26.4": "protocol-icons/778.png",
    "26.3": "protocol-icons/777.png",
    "26.2": "protocol-icons/776.png",
    "26.1-26.1.2": "protocol-icons/775.png",
    "1.21.11": "protocol-icons/774.png",
    "1.21.9-1.21.10": "protocol-icons/773.png",
    "1.21.7-1.21.8": "protocol-icons/772.png",
    "1.21.6": "protocol-icons/771.png",
    "1.21.5": "protocol-icons/770.png",
    "1.21.4": "protocol-icons/769.png",
    "1.21.2-1.21.3": "protocol-icons/768.png",
    "1.21-1.21.1": "protocol-icons/767.png",
    "1.20.5-1.20.6": "protocol-icons/766.png",
    "1.20.3-1.20.4": "protocol-icons/765.png",
    "1.20.2": "protocol-icons/764.png",
    "1.20-1.20.1": "protocol-icons/763.png",
    "1.19.4": "protocol-icons/762.png",
    "1.19.3": "protocol-icons/761.png",
    "1.19.1-1.19.2": "protocol-icons/760.png",
    "1.19": "protocol-icons/759.png",
    "1.18.2": "protocol-icons/758.png",
    "1.18-1.18.1": "protocol-icons/757.png",
    "1.17.1": "protocol-icons/756.png",
    "1.17": "protocol-icons/755.png",
    "1.16.4-1.16.5": "protocol-icons/754.png",
    "1.16.3": "protocol-icons/753.png",
    "1.16.2": "protocol-icons/751.png",
    "1.16.1": "protocol-icons/736.png",
    "1.16": "protocol-icons/735.png",
    "1.15.2": "protocol-icons/578.png",
    "1.15.1": "protocol-icons/575.png",
    "1.15": "protocol-icons/573.png",
    "1.14.4": "protocol-icons/498.png",
    "1.14.3": "protocol-icons/490.png",
    "1.14.2": "protocol-icons/485.png",
    "1.14.1": "protocol-icons/480.png",
    "1.14": "protocol-icons/477.png",
    "1.13.2": "protocol-icons/404.png",
    "1.13.1": "protocol-icons/401.png",
    "1.13": "protocol-icons/393.png",
    "1.12.2": "protocol-icons/340.png",
    "1.12.1": "protocol-icons/338.png",
    "1.12": "protocol-icons/335.png",
    "1.11.1-1.11.2": "protocol-icons/316.png",
    "1.11": "protocol-icons/315.png",
    "1.10.x": "protocol-icons/210.png",
    "1.9.3-1.9.4": "protocol-icons/110.png",
    "1.9.2": "protocol-icons/109.png",
    "1.9.1": "protocol-icons/108.png",
    "1.9": "protocol-icons/107.png",
    "1.8.x": "protocol-icons/47.png",
    "1.7.6-1.7.10": "protocol-icons/5.png",
    "1.7.2-1.7.5": "protocol-icons/4.png",
};

export function isAutoDetect(protocol: Pick<Protocol, "name" | "version"> | null | undefined): boolean {
    return protocol?.version === AUTO_DETECT_VERSION || protocol?.name === AUTO_DETECT_NAME;
}

export function protocolLabel(protocol: Pick<Protocol, "name" | "version"> | null | undefined): string {
    if (!protocol) {
        return "—";
    }
    return isAutoDetect(protocol) ? AUTO_DETECT_LABEL : protocol.name || "—";
}

export function protocolIcon(name: string): string | null {
    return protocolIcons[name] ?? null;
}

export function protocolIconFor(protocol: Pick<Protocol, "name" | "version"> | null | undefined): string | null {
    if (!protocol) {
        return null;
    }
    return protocolIcon(isAutoDetect(protocol) ? AUTO_DETECT_NAME : protocol.name);
}
