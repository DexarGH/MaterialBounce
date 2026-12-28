<script lang="ts">
    import ClickGui from "./ClickGui.svelte";
    import GlobalSettings from "./GlobalSettings.svelte";
    import MarketplaceView from "./marketplace/MarketplaceView.svelte";
    import HudEditor from "./tabs/hud_editor/HudEditor.svelte";
    import {darken, gridSize, os, scaleFactor, snappingEnabled} from "./clickgui_store";
    import type {ConfigurableSetting, TogglableSetting} from "../../integration/types";
    import {onDestroy, onMount} from "svelte";
    import {
        clickGuiPanelIn,
        clickGuiPanelOut,
        clickGuiSurfaceIn,
        clickGuiSurfaceOut,
        fadeIn,
        fadeOut,
        slide,
        slideOut,
        type ClickGuiPhase,
        type ClickGuiView
    } from "../../util/motion";
    import {
        deleteScreen,
        getClientInfo,
        getGameWindow,
        getModuleSettings,
        setHudEditorSelected,
        setTyping
    } from "../../integration/rest";
    import {listen} from "../../integration/ws";
    import type {
        ClickGuiValueChangeEvent,
        ModuleActivationEvent,
        ScaleFactorChangeEvent
    } from "../../integration/events";
    import {isTextEntry} from "../../util/utils";
    import {persistentDataLoaded, setItem} from "../../integration/persistent_storage";
    import {escapeLayer} from "../../integration/escape";

    type View = ClickGuiView;

    const VIEW_KEY = "clickgui.nav.view";
    const LEGACY_SUBVIEW_KEY = "clickgui.nav.subview";
    const VIEWS: View[] = ["modules", "hud-editor", "settings", "marketplace"];
    const OPEN_DURATION = 520;
    const CLOSE_DURATION = 240;

    const navItems: { id: View; label: string }[] = [
        {id: "modules", label: "Modules"},
        {id: "hud-editor", label: "HUD Editor"},
        {id: "settings", label: "Settings"},
        {id: "marketplace", label: "Marketplace"}
    ];

    let view = $state<View>("modules");
    let restored = $state(false);
    let navDirection = 1;
    let rendered = $state(false);
    let phase = $state<ClickGuiPhase>("closed");
    let openTimer: ReturnType<typeof setTimeout> | undefined;
    let closeTimer: ReturnType<typeof setTimeout> | undefined;
    let animationId = 0;
    let deleting = false;
    let escapeOpen = false;

    const escapeLayerHandle = escapeLayer(requestClose);

    function clearAnimationTimers() {
        if (openTimer !== undefined) {
            clearTimeout(openTimer);
            openTimer = undefined;
        }

        if (closeTimer !== undefined) {
            clearTimeout(closeTimer);
            closeTimer = undefined;
        }
    }

    function setLayerOpen(open: boolean) {
        if (escapeOpen === open) {
            return;
        }

        escapeOpen = open;
        escapeLayerHandle.setOpen(open);
    }

    function startOpen() {
        if (deleting || phase === "opening" || phase === "open") {
            return;
        }

        clearAnimationTimers();
        const current = ++animationId;

        phase = "opening";
        rendered = true;
        setLayerOpen(true);

        openTimer = setTimeout(() => {
            openTimer = undefined;
            if (current !== animationId || phase !== "opening") {
                return;
            }

            phase = "open";
        }, OPEN_DURATION);
    }

    function requestClose() {
        if (phase !== "opening" && phase !== "open") {
            return;
        }

        clearAnimationTimers();
        const current = ++animationId;

        phase = "closing";
        rendered = false;

        closeTimer = setTimeout(() => {
            closeTimer = undefined;
            void finishClose(current);
        }, CLOSE_DURATION);
    }

    async function finishClose(current: number) {
        if (current !== animationId || phase !== "closing") {
            return;
        }

        deleting = true;
        try {
            await deleteScreen();
        } catch (error) {
            console.error("[ClickGUI] Failed to close screen", error);
        } finally {
            deleting = false;
        }

        if (current !== animationId) {
            return;
        }

        setLayerOpen(false);
        phase = "closed";
    }

    onDestroy(() => {
        animationId++;
        clearAnimationTimers();
    });

    function selectView(id: View) {
        if (id === view) {
            return;
        }

        navDirection = VIEWS.indexOf(id) > VIEWS.indexOf(view) ? 1 : -1;
        view = id;
    }

    let minecraftScaleFactor = $state(2);
    let clickGuiScaleFactor = $state(1);

    $effect(() => {
        $scaleFactor = minecraftScaleFactor * clickGuiScaleFactor;
    });

    $effect(() => {
        if (restored) {
            setItem(VIEW_KEY, view);
        }
    });

    // Everything except the HUD editor sits on a dimmed backdrop
    $effect(() => {
        if (restored) {
            $darken = view !== "hud-editor";
        }
    });

    async function restoreNavigation() {
        await persistentDataLoaded;

        const storedView = localStorage.getItem(VIEW_KEY);
        if (storedView === "clickgui") {
            view = localStorage.getItem(LEGACY_SUBVIEW_KEY) === "hud-editor" ? "hud-editor" : "modules";
        } else if (storedView && VIEWS.includes(storedView as View)) {
            view = storedView as View;
        }

        restored = true;
    }

    async function handleFocusIn(event: FocusEvent) {
        await setTyping(isTextEntry(event.target));
    }

    async function handleFocusOut(event: FocusEvent) {
        await setTyping(isTextEntry(event.relatedTarget));
    }

    function applyValues(configurable: ConfigurableSetting) {
        const scaleValue = configurable.value.find(v => v.name === "Scale");
        const snappingValue = configurable.value.find(v => v.name === "Snapping") as TogglableSetting | undefined;

        if (scaleValue) {
            clickGuiScaleFactor = scaleValue.value as number;
        }

        if (snappingValue) {
            $snappingEnabled = snappingValue.value.find(v => v.name === "Enabled")?.value as boolean ?? true;
            $gridSize = snappingValue.value.find(v => v.name === "GridSize")?.value as number ?? 10;
        }
    }

    onMount(async () => {
        startOpen();
        await setHudEditorSelected(false);
        restoreNavigation();

        try {
            $os = (await getClientInfo()).os;
        } catch (error) {
            console.error("[ClickGUI] Failed to read client info", error);
        }

        try {
            const gameWindow = await getGameWindow();
            minecraftScaleFactor = gameWindow.scaleFactor;
        } catch (error) {
            console.error("[ClickGUI] Failed to read game window", error);
        }

        try {
            const clickGuiSettings = await getModuleSettings("ClickGUI");
            applyValues(clickGuiSettings);
        } catch (error) {
            console.error("[ClickGUI] Failed to read ClickGUI settings", error);
        }

        await setTyping(false);
    });

    listen("scaleFactorChange", (e: ScaleFactorChangeEvent) => {
        minecraftScaleFactor = e.scaleFactor;
    });

    listen("clickGuiValueChange", (e: ClickGuiValueChangeEvent) => {
        applyValues(e.configurable);
    });

    listen("moduleActivation", (event: ModuleActivationEvent) => {
        if (event.moduleName === "ClickGUI") {
            startOpen();
        }
    });
</script>

<svelte:window onfocusin={handleFocusIn} onfocusout={handleFocusOut}/>

{#if rendered}
    <div
            class="tabbed-clickgui"
            class:closing={phase === "closing"}
    >
        <div
                class="clickgui-backdrop"
                class:darken={$darken}
                in:fadeIn|global={{duration: 340}}
                out:fadeOut|global={{duration: 200}}
        ></div>

        {#if view === "hud-editor"}
            <div
                    class="hud-editor-layer"
                    in:clickGuiPanelIn|global={{
                        phase: () => phase,
                        view: () => view,
                        dir: () => navDirection,
                        tabDistance: 32,
                        tabDuration: 320
                    }}
                    out:clickGuiPanelOut|global={{
                        phase: () => phase,
                        view: () => view,
                        dir: () => navDirection,
                        tabDistance: 24,
                        tabDuration: 180
                    }}
            >
                <HudEditor/>
            </div>
        {:else}
            <section
                    class="clickgui-window"
                    aria-label="ClickGUI"
                    in:clickGuiSurfaceIn|global={{phase: () => phase, dir: () => navDirection}}
                    out:clickGuiSurfaceOut|global={{phase: () => phase, dir: () => navDirection}}
            >
                <div class="view-content">
                    {#key view}
                        <div
                                class="view-panel"
                                in:clickGuiPanelIn|global={{phase: () => phase, view: () => view, dir: () => navDirection}}
                                out:clickGuiPanelOut|global={{phase: () => phase, view: () => view, dir: () => navDirection}}
                        >
                            {#if view === "modules"}
                                <ClickGui/>
                            {:else if view === "settings"}
                                <GlobalSettings/>
                            {:else}
                                <MarketplaceView/>
                            {/if}
                        </div>
                    {/key}
                </div>
            </section>
        {/if}

        <nav
                class="bottom-nav"
                aria-label="ClickGUI navigation"
                in:slide|global={{y: 22, duration: 420, delay: 70}}
                out:slideOut|global={{y: 16, duration: 190}}
        >
            {#each navItems as item (item.id)}
                <button
                        class="nav-item"
                        class:active={view === item.id}
                        aria-current={view === item.id ? "page" : undefined}
                        onclick={() => selectView(item.id)}
                        type="button"
                >
                    <span class="nav-indicator" aria-hidden="true">
                        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">
                            {#if item.id === "modules"}
                                <rect x="3.5" y="3.5" width="7" height="7" rx="2"/>
                                <rect x="13.5" y="3.5" width="7" height="7" rx="2"/>
                                <rect x="3.5" y="13.5" width="7" height="7" rx="2"/>
                                <rect x="13.5" y="13.5" width="7" height="7" rx="2"/>
                            {:else if item.id === "hud-editor"}
                                <rect x="3" y="4" width="18" height="16" rx="3"/>
                                <path d="M3 10h18M9 10v10"/>
                            {:else if item.id === "settings"}
                                <path d="M4 7h8M16 7h4M4 12h3M11 12h9M4 17h10M18 17h2"/>
                                <circle cx="14" cy="7" r="2"/>
                                <circle cx="9" cy="12" r="2"/>
                                <circle cx="16" cy="17" r="2"/>
                            {:else}
                                <path d="M5.5 8.5h13l-.9 10a2 2 0 0 1-2 1.8H8.4a2 2 0 0 1-2-1.8l-.9-10Z"/>
                                <path d="M9 8.5V6.8a3 3 0 0 1 6 0v1.7"/>
                            {/if}
                        </svg>
                    </span>
                    <span class="nav-label">{item.label}</span>
                </button>
            {/each}
        </nav>
    </div>
{/if}

<style lang="scss">
  .tabbed-clickgui {
    position: absolute;
    inset: 0;
    overflow: hidden;
    display: flex;
    align-items: center;
    justify-content: center;
    padding: 26px 26px 112px;

    &.closing {
      pointer-events: none;
    }
  }

  .clickgui-backdrop {
    position: absolute;
    inset: 0;
    pointer-events: none;
    transition: background-color 0.35s var(--ios-ease);

    &.darken {
      background-color: color-mix(in srgb, black 54%, transparent);
    }
  }

  .hud-editor-layer {
    position: absolute;
    inset: 0;
  }

  .clickgui-window {
    position: relative;
    width: min(1180px, 100%);
    height: min(780px, 100%);
    border-radius: 38px;
    overflow: hidden;
    background-color: color-mix(in srgb, var(--md-surface-container-low) 95%, transparent);
    border: 1px solid color-mix(in srgb, var(--md-on-surface) 12%, transparent);
    box-shadow:
            0 26px 80px rgba(0, 0, 0, 0.52),
            0 10px 24px rgba(0, 0, 0, 0.3),
            inset 0 1px 0 rgba(255, 255, 255, 0.12);
  }

  .view-content {
    position: absolute;
    inset: 0;
  }

  .view-panel {
    position: absolute;
    inset: 0;
  }

  .bottom-nav {
    position: fixed;
    left: 0;
    right: 0;
    bottom: 18px;
    width: fit-content;
    margin: 0 auto;
    z-index: 1100;
    display: flex;
    gap: 4px;
    padding: 8px 10px;
    border-radius: 34px;
    background-color: color-mix(in srgb, var(--md-surface-container-high) 88%, transparent);
    border: 1px solid color-mix(in srgb, var(--md-on-surface) 11%, transparent);
    box-shadow: var(--md-elevation-2), inset 0 1px 0 rgba(255, 255, 255, 0.1);
  }

  .nav-item {
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 2px;
    min-width: 100px;
    padding: 6px 14px 7px;
    border: none;
    border-radius: 26px;
    background: transparent;
    color: var(--md-on-surface-variant);
    font-family: inherit;
    cursor: pointer;
    transition:
            color 0.25s ease,
            background-color 0.25s ease,
            transform 0.292s var(--ios-spring);

    &:hover {
      background-color: var(--md-state-hover);
      color: var(--md-on-surface);

      .nav-indicator svg {
        transform: translateY(-2px) scale(1.1);
      }
    }

    &:active {
      transform: scale(0.95);
    }

    &.active {
      color: var(--md-on-secondary-container);

      .nav-indicator {
        background-color: var(--md-secondary-container);
        transform: scale(1.06);
      }

      .nav-indicator svg {
        transform: scale(1.05);
      }
    }
  }

  .nav-indicator {
    display: flex;
    align-items: center;
    justify-content: center;
    width: 58px;
    height: 32px;
    border-radius: 22px;
    transition:
            background-color 0.292s var(--ios-spring),
            transform 0.292s var(--ios-spring);

    svg {
      display: block;
      width: 22px;
      height: 22px;
      transition: transform 0.292s var(--ios-bouncy);
    }
  }

  .nav-label {
    font-size: 12px;
    font-weight: 500;
    letter-spacing: 0.01em;
    white-space: nowrap;
  }

  @media (max-width: 720px) {
    .tabbed-clickgui {
      padding: 16px 16px 92px;
    }

    .clickgui-window {
      border-radius: 32px;
    }

    .bottom-nav {
      bottom: 12px;
      padding: 6px 8px;
    }

    .nav-item {
      min-width: 82px;
      padding: 5px 8px 6px;
    }

    .nav-indicator {
      width: 48px;
      height: 28px;
    }

    .nav-label {
      font-size: 11px;
    }
  }
</style>
