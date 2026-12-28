import {connectToServer, getSelectedProtocol, setSelectedProtocol} from "../../../integration/rest";
import {updatePersistentData} from "../../../integration/persistent_storage";
import type {Protocol} from "../../../integration/types";
import {isAutoDetect} from "./protocol_icons";

export const SERVER_PROTOCOL_STORAGE_KEY = "multiplayer_server_protocols";
const PENDING_PROTOCOL_RESTORE_KEY = "multiplayer_protocol_restore";

export type ServerProtocolOverrides = Record<string, Protocol>;

interface PendingProtocolRestore {
    previous: Protocol;
    applied: Protocol;
    address: string;
}

function normalizeAddress(address: string): string {
    return address.trim().toLowerCase();
}

function isProtocol(value: unknown): value is Protocol {
    if (!value || typeof value !== "object") {
        return false;
    }

    const candidate = value as Partial<Protocol>;
    return typeof candidate.name === "string"
        && typeof candidate.version === "number"
        && Number.isFinite(candidate.version);
}

function parseProtocol(value: unknown, allowAuto: boolean): Protocol | null {
    if (!isProtocol(value) || (value.version < 0 && !allowAuto)) {
        return null;
    }
    if (!allowAuto && isAutoDetect(value)) {
        return null;
    }
    return {name: value.name, version: value.version};
}

function readJson(key: string): unknown {
    try {
        const raw = localStorage.getItem(key);
        return raw ? JSON.parse(raw) : null;
    } catch {
        return null;
    }
}

export function readServerProtocolOverrides(): ServerProtocolOverrides {
    const parsed = readJson(SERVER_PROTOCOL_STORAGE_KEY);
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
        return {};
    }

    const overrides: ServerProtocolOverrides = {};
    for (const [address, value] of Object.entries(parsed as Record<string, unknown>)) {
        const protocol = parseProtocol(value, false);
        if (protocol) {
            overrides[normalizeAddress(address)] = protocol;
        }
    }
    return overrides;
}

export function serverProtocolOverrideFor(overrides: ServerProtocolOverrides, address: string): Protocol | null {
    return overrides[normalizeAddress(address)] ?? null;
}

export function getServerProtocolOverride(address: string): Protocol | null {
    return serverProtocolOverrideFor(readServerProtocolOverrides(), address);
}

export async function saveServerProtocolOverride(address: string, protocol: Protocol | null): Promise<ServerProtocolOverrides> {
    const overrides = readServerProtocolOverrides();
    const key = normalizeAddress(address);

    if (protocol) {
        overrides[key] = {name: protocol.name, version: protocol.version};
    } else {
        delete overrides[key];
    }

    localStorage.setItem(SERVER_PROTOCOL_STORAGE_KEY, JSON.stringify(overrides));
    void updatePersistentData();
    return overrides;
}

function readPendingRestore(): PendingProtocolRestore | null {
    const parsed = readJson(PENDING_PROTOCOL_RESTORE_KEY);
    if (!parsed || typeof parsed !== "object") {
        return null;
    }

    const candidate = parsed as Partial<PendingProtocolRestore>;
    const previous = parseProtocol(candidate.previous, true);
    const applied = parseProtocol(candidate.applied, false);
    if (!previous || !applied || typeof candidate.address !== "string") {
        return null;
    }

    return {previous, applied, address: candidate.address};
}

function writePendingRestore(pending: PendingProtocolRestore) {
    localStorage.setItem(PENDING_PROTOCOL_RESTORE_KEY, JSON.stringify(pending));
    void updatePersistentData();
}

function clearPendingRestore() {
    localStorage.removeItem(PENDING_PROTOCOL_RESTORE_KEY);
    void updatePersistentData();
}

let restorePromise: Promise<void> | null = null;

async function performRestore(force: boolean): Promise<void> {
    const pending = readPendingRestore();
    if (!pending) {
        return;
    }

    if (isAutoDetect(pending.previous)) {
        clearPendingRestore();
        return;
    }

    try {
        if (!force) {
            const current = await getSelectedProtocol();
            if (current.version !== pending.applied.version || current.version === pending.previous.version) {
                clearPendingRestore();
                return;
            }
        }

        await setSelectedProtocol(pending.previous);
        clearPendingRestore();
    } catch (error) {
        console.error("[ProtocolOverride] Failed to restore global protocol", error);
        throw error;
    }
}

export function restorePendingGlobalProtocol(force = false): Promise<void> {
    if (restorePromise) {
        return restorePromise;
    }

    restorePromise = performRestore(force).finally(() => {
        restorePromise = null;
    });
    return restorePromise;
}

export async function connectWithServerProtocol(address: string): Promise<void> {
    const override = getServerProtocolOverride(address);
    if (!override) {
        await connectToServer(address);
        return;
    }

    let current: Protocol;
    try {
        current = await getSelectedProtocol();
    } catch (error) {
        console.error("[ProtocolOverride] Failed to read global protocol", error);
        await connectToServer(address);
        return;
    }

    if (current.version === override.version) {
        await connectToServer(address);
        return;
    }

    if (isAutoDetect(current)) {
        console.warn("[ProtocolOverride] Cannot apply a per-server protocol while global Auto Detect is selected");
        await connectToServer(address);
        return;
    }

    const existing = readPendingRestore();
    const previous = existing && existing.applied.version === current.version && !isAutoDetect(existing.previous)
        ? existing.previous
        : current;

    writePendingRestore({
        previous,
        applied: {name: override.name, version: override.version},
        address: normalizeAddress(address)
    });

    let applied = false;
    try {
        await setSelectedProtocol(override);
        applied = true;
        await connectToServer(address);
    } catch (error) {
        try {
            await restorePendingGlobalProtocol(applied);
        } catch (restoreError) {
            console.error("[ProtocolOverride] Failed to roll back protocol override", restoreError);
        }
        throw error;
    }
}

const MENU_SCREENS = new Set([
    "title",
    "multiplayer",
    "altmanager",
    "singleplayer",
    "proxymanager"
]);

export function handleProtocolRouteChange(screenName: string) {
    if (!MENU_SCREENS.has(screenName) || !readPendingRestore()) {
        return;
    }

    void restorePendingGlobalProtocol().catch(() => {
    });
}
