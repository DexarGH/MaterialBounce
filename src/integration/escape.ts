import {onDestroy, tick} from "svelte";
import {get} from "svelte/store";
import {location} from "svelte-spa-router";
import {keepScreenEscape} from "./rest";
import {listenAlways} from "./ws";

interface Layer {
    close: () => void;
}

// In the order they opened, so the innermost is last
const openLayers = new Set<Layer>();

const KEEP_RETRY_DELAY = 60;
const KEEP_RETRY_LIMIT = 8;

let clientKeepsEscape = false;
let screenEpoch = 0;
let syncing = false;
let syncQueued = false;

/**
 * The client closes the screen on Esc unless the page keeps the key, which it does while a layer is open.
 */
async function syncClient() {
    syncQueued = true;
    if (syncing) {
        return;
    }
    syncing = true;

    let retries = 0;

    try {
        while (syncQueued) {
            syncQueued = false;

            // A route change closes the layers of the page it leaves, which Svelte has not done yet
            await tick();

            const keep = openLayers.size > 0;
            if (keep === clientKeepsEscape) {
                retries = 0;
                continue;
            }

            const epoch = screenEpoch;
            const screenName = get(location).slice(1);

            try {
                await keepScreenEscape(screenName, keep);

                if (epoch !== screenEpoch) {
                    clientKeepsEscape = false;
                    syncQueued = true;
                    continue;
                }

                clientKeepsEscape = keep;
                retries = 0;
            } catch (error) {
                if (epoch !== screenEpoch) {
                    clientKeepsEscape = false;
                    syncQueued = true;
                } else if (!keep) {
                    clientKeepsEscape = false;
                    retries = 0;
                } else if (openLayers.size > 0 && retries < KEEP_RETRY_LIMIT) {
                    retries++;
                    syncQueued = true;
                    await new Promise(resolve => setTimeout(resolve, KEEP_RETRY_DELAY));
                } else {
                    retries = 0;
                    console.error(error);
                }
            }
        }
    } finally {
        syncing = false;
        if (syncQueued) {
            void syncClient();
        }
    }
}

// The client takes Esc back whenever a screen opens, so layers that are still open have to keep it again
function handleScreenOpen() {
    screenEpoch++;
    clientKeepsEscape = false;
    void syncClient();
}

location.subscribe(handleScreenOpen);

// The in-game ClickGUI keeps its page loaded while closed, so its route does not change when it opens again
listenAlways("moduleActivation", event => {
    if (event.moduleName === "ClickGUI") {
        handleScreenOpen();
    }
});

window.addEventListener("keydown", event => {
    if (event.key === "Escape") {
        [...openLayers].at(-1)?.close();
    }
});

/**
 * Makes Esc close a dialog, dropdown or search of the calling component before it closes the screen.
 * The component says when that layer is open: `$: layer.setOpen(expanded)`.
 */
export function escapeLayer(close: () => void) {
    const layer = {close};

    function setOpen(open: boolean) {
        if (open) {
            openLayers.add(layer);
        } else {
            openLayers.delete(layer);
        }
        void syncClient();
    }

    onDestroy(() => setOpen(false));

    return {setOpen};
}
