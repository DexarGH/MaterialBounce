const BUILD_POLL_INTERVAL_MS = 3000;

function readAssets(html: string): string {
    return [...html.matchAll(/(?:src|href)="([^"]*\/assets\/[^"]+)"/g)]
        .map((match) => match[1])
        .join("|");
}

export function watchForNewBuild(): () => void {
    let baseline: string | null = null;
    let busy = false;

    async function currentBuild(): Promise<string | null> {
        const response = await fetch(`${location.pathname}?build=${Date.now()}`, {cache: "no-store"});
        if (!response.ok) {
            return null;
        }
        return readAssets(await response.text());
    }

    async function check(): Promise<void> {
        if (busy) {
            return;
        }
        busy = true;
        try {
            const build = await currentBuild();
            if (!build) {
                return;
            }
            if (baseline === null) {
                baseline = build;
            } else if (build !== baseline) {
                location.reload();
            }
        } catch {
        } finally {
            busy = false;
        }
    }

    void check();
    const interval = window.setInterval(() => void check(), BUILD_POLL_INTERVAL_MS);
    const onFocus = () => void check();
    window.addEventListener("focus", onFocus);

    return () => {
        window.clearInterval(interval);
        window.removeEventListener("focus", onFocus);
    };
}
