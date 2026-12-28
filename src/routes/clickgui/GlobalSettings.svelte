<script lang="ts">
    import {onMount} from "svelte";
    import type {ConfigurableSetting} from "../../integration/types";
    import {
        getBackgroundShaderEnabled,
        getGlobalSettings,
        setBackgroundShaderEnabled,
        setGlobalSettings
    } from "../../integration/rest";
    import {assetUrl} from "../../integration/util";
    import GenericSetting from "./setting/common/GenericSetting.svelte";
    import Switch from "./setting/common/Switch.svelte";
    import {motionRuntime} from "../../util/motion_runtime";

    type SaveStatus = "idle" | "saving" | "saved";

    let globalSettings = $state<ConfigurableSetting | null>(null);
    let loading = $state(true);
    let loadError = $state<string | null>(null);
    let saveError = $state<string | null>(null);
    let saveStatus = $state<SaveStatus>("idle");
    let shaderLoading = $state(true);
    let shaderAvailable = $state(true);
    let shaderEnabled = $state(false);
    let shaderBusy = $state(false);
    let shaderError = $state<string | null>(null);

    let saveSequence = 0;
    let saveStatusTimer: ReturnType<typeof setTimeout> | null = null;

    async function fetchGlobalSettings() {
        loading = true;
        loadError = null;

        try {
            globalSettings = await getGlobalSettings();
        } catch (error) {
            console.error("[Settings] Failed to load global settings", error);
            loadError = error instanceof Error ? error.message : "Failed to load global settings";
        } finally {
            loading = false;
        }
    }

    async function updateGlobalSettings() {
        if (!globalSettings) {
            return;
        }

        const sequence = ++saveSequence;
        saveError = null;
        saveStatus = "saving";

        try {
            await setGlobalSettings($state.snapshot(globalSettings) as ConfigurableSetting);
            if (sequence !== saveSequence) {
                return;
            }

            saveStatus = "saved";
            if (saveStatusTimer !== null) {
                clearTimeout(saveStatusTimer);
            }
            saveStatusTimer = setTimeout(() => {
                saveStatusTimer = null;
                if (sequence === saveSequence) {
                    saveStatus = "idle";
                }
            }, 1600);
        } catch (error) {
            if (sequence !== saveSequence) {
                return;
            }

            console.error("[Settings] Failed to save global settings", error);
            saveStatus = "idle";
            saveError = error instanceof Error ? error.message : "Failed to save global settings";
        }
    }

    async function fetchShaderState() {
        shaderLoading = true;
        try {
            shaderEnabled = await getBackgroundShaderEnabled();
            shaderAvailable = true;
        } catch {
            shaderAvailable = false;
        } finally {
            shaderLoading = false;
        }
    }

    async function updateShader() {
        if (!shaderAvailable || shaderBusy) {
            return;
        }

        const desired = shaderEnabled;
        shaderBusy = true;
        shaderError = null;
        try {
            await setBackgroundShaderEnabled(desired);
            shaderEnabled = await getBackgroundShaderEnabled();
        } catch (error) {
            shaderEnabled = !desired;
            shaderError = error instanceof Error ? error.message : "Failed to update shader background";
        } finally {
            shaderBusy = false;
        }
    }

    onMount(() => {
        void fetchGlobalSettings();
        void fetchShaderState();

        return () => {
            if (saveStatusTimer !== null) {
                clearTimeout(saveStatusTimer);
            }
        };
    });
</script>

<div class="clickgui-page global-settings-page">
    <header class="page-head">
        <div class="head-titles">
            <h1>Settings</h1>
            <span class="head-sub">Global preferences that apply across every module</span>
        </div>

        <div class="save-status" class:saved={saveStatus === "saved"} aria-live="polite">
            {#if saveStatus === "saving"}
                <span class="status-spinner" aria-hidden="true"></span>
                Saving...
            {:else if saveStatus === "saved"}
                <span class="status-dot" aria-hidden="true"></span>
                Saved
            {/if}
        </div>
    </header>

    {#if saveError}
        <div class="banner" role="alert">
            <span class="banner-icon" aria-hidden="true">!</span>
            <span class="banner-text">{saveError}</span>
            <button
                    class="banner-close"
                    aria-label="Dismiss error"
                    onclick={() => (saveError = null)}
                    type="button"
            >
                <span class="mask-icon" style={`--icon: url('${assetUrl("img/menu/icon-close.svg")}')`}></span>
            </button>
        </div>
    {/if}

    <div class="settings-scroll">
        <div class="settings-wrap">
            <section class="settings-card theme-card" aria-label="Theme">
                <div class="theme-row">
                    <div class="theme-copy">
                        <div class="row-title">Animated shader background</div>
                        <div class="row-desc">Moving GLSL scene instead of the static fallback image.</div>
                    </div>
                    <div class="theme-control">
                        {#if shaderLoading}
                            <span class="row-loading"><span class="status-spinner" aria-hidden="true"></span>Checking</span>
                        {:else if !shaderAvailable}
                            <span class="row-unavailable">Unavailable</span>
                        {:else}
                            <Switch
                                    name="Enabled"
                                    bind:value={shaderEnabled}
                                    disabled={shaderBusy}
                                    on:change={updateShader}
                            />
                        {/if}
                    </div>
                </div>

                {#if shaderError}
                    <div class="row-error" role="alert">{shaderError}</div>
                {/if}

                <div class="theme-divider"></div>

                <div class="motion-row">
                    <div class="motion-copy">
                        <div class="row-title">Animation pacing</div>
                        <div class="row-desc">
                            {#if $motionRuntime.status === "measuring"}
                                Measuring display refresh rate and frame stability...
                            {:else if $motionRuntime.status === "unsupported"}
                                Display refresh rate cannot be measured in this environment.
                            {:else if $motionRuntime.cappedAt60}
                                Unstable frame rate detected ({$motionRuntime.measuredFps} FPS measured). Animations are locked to 60 FPS.
                            {:else}
                                Animations follow the monitor refresh rate ({$motionRuntime.refreshRate} Hz, {$motionRuntime.measuredFps} FPS measured).
                            {/if}
                        </div>
                    </div>
                    <span
                            class="pacing-badge"
                            class:capped={$motionRuntime.cappedAt60}
                            class:active={$motionRuntime.status === "stable"}
                            aria-live="polite"
                    >
                        {#if $motionRuntime.status === "measuring"}
                            Measuring
                        {:else if $motionRuntime.status === "unsupported"}
                            Unknown
                        {:else if $motionRuntime.cappedAt60}
                            60 FPS cap
                        {:else}
                            {$motionRuntime.refreshRate} Hz
                        {/if}
                    </span>
                </div>
            </section>
        </div>

        {#if loading}
            <div class="settings-wrap" aria-hidden="true">
                <div class="settings-card skeleton-card">
                    {#each Array(6) as _, index (index)}
                        <div class="setting-skeleton">
                            <span class="sk-label"></span>
                            <span class="sk-control"></span>
                        </div>
                    {/each}
                </div>
            </div>
        {:else if loadError}
            <div class="empty-state">
                <div class="empty-icon">
                    <span class="mask-icon" style={`--icon: url('${assetUrl("img/menu/icon-close.svg")}')`}></span>
                </div>
                <div class="empty-title">Could not load settings</div>
                <div class="empty-text">{loadError}</div>
                <button class="tonal-button" onclick={() => fetchGlobalSettings()} type="button">Try again</button>
            </div>
        {:else if globalSettings && globalSettings.value.length > 0}
            <div class="settings-wrap">
                <section class="settings-card" aria-label="Global settings">
                    {#each globalSettings.value as _, index (globalSettings.value[index].name)}
                        <GenericSetting
                                path="clickgui.settings"
                                bind:setting={globalSettings.value[index]}
                                on:change={updateGlobalSettings}
                        />
                    {/each}
                </section>
            </div>
        {:else}
            <div class="empty-state">
                <div class="empty-icon">
                    <span class="mask-icon" style={`--icon: url('${assetUrl("img/menu/icon-options.svg")}')`}></span>
                </div>
                <div class="empty-title">No global settings</div>
                <div class="empty-text">This client build does not expose any global settings.</div>
            </div>
        {/if}
    </div>
</div>

<style lang="scss">
  .global-settings-page {
    position: absolute;
    inset: 0;
    display: flex;
    flex-direction: column;
    gap: 14px;
    padding: 28px 26px;
    color: var(--md-on-surface);
  }

  .page-head {
    display: flex;
    align-items: flex-end;
    justify-content: space-between;
    flex-wrap: wrap;
    gap: 12px 16px;
    flex: none;
    padding: 0 4px;
  }

  .head-titles {
    min-width: 0;

    h1 {
      font-size: 26px;
      font-weight: 500;
      letter-spacing: -0.02em;
      line-height: 1.15;
      color: var(--md-on-surface);
    }
  }

  .head-sub {
    display: block;
    margin-top: 4px;
    font-size: 12px;
    color: var(--md-on-surface-variant);
  }

  .save-status {
    display: inline-flex;
    align-items: center;
    gap: 6px;
    min-height: 28px;
    padding: 4px 12px;
    border-radius: 999px;
    font-size: 11px;
    font-weight: 600;
    letter-spacing: 0.01em;
    color: var(--md-on-surface-variant);
    transition: color 0.2s ease, background-color 0.2s ease;

    &:empty {
      padding: 0;
    }

    &.saved {
      background-color: color-mix(in srgb, var(--accent-color) 15%, transparent);
      color: var(--md-primary);
    }
  }

  .status-dot {
    width: 6px;
    height: 6px;
    border-radius: 50%;
    background-color: currentColor;
  }

  .status-spinner {
    width: 12px;
    height: 12px;
    border-radius: 50%;
    border: 2px solid color-mix(in srgb, var(--md-primary) 25%, transparent);
    border-top-color: var(--md-primary);
    animation: spin 0.8s linear infinite;
  }

  .banner {
    display: flex;
    align-items: center;
    gap: 10px;
    flex: none;
    padding: 10px 10px 10px 14px;
    border-radius: 22px;
    background-color: var(--md-error-container);
    color: var(--md-on-error-container);
    font-size: 12px;
    font-weight: 500;
  }

  .banner-icon {
    display: flex;
    align-items: center;
    justify-content: center;
    flex: none;
    width: 20px;
    height: 20px;
    border-radius: 50%;
    background-color: var(--md-on-error-container);
    color: var(--md-error-container);
    font-size: 12px;
    font-weight: 700;
  }

  .banner-text {
    flex: 1;
    min-width: 0;
    overflow-wrap: anywhere;
  }

  .banner-close {
    display: flex;
    align-items: center;
    justify-content: center;
    flex: none;
    width: 28px;
    height: 28px;
    border: none;
    border-radius: 50%;
    background: transparent;
    color: inherit;
    cursor: pointer;
    opacity: 0.75;
    transition: background-color 0.15s ease, opacity 0.15s ease;

    &:hover {
      opacity: 1;
      background-color: color-mix(in srgb, currentColor 14%, transparent);
    }
  }

  .mask-icon {
    display: block;
    width: 18px;
    height: 18px;
    background-color: currentColor;
    -webkit-mask: var(--icon) center / contain no-repeat;
    mask: var(--icon) center / contain no-repeat;
  }

  .banner-close .mask-icon {
    width: 13px;
    height: 13px;
  }

  .settings-scroll {
    flex: 1;
    min-height: 0;
    overflow-y: auto;
    padding: 2px 6px 12px 2px;
  }

  .settings-wrap {
    width: 100%;
    max-width: 920px;
    margin: 0 auto;
  }

  .settings-wrap + .settings-wrap {
    margin-top: 12px;
  }

  .theme-card {
    padding: 16px 20px;
    border-radius: 36px;
  }

  .theme-row,
  .motion-row {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 20px;
  }

  .theme-copy,
  .motion-copy {
    min-width: 0;
  }

  .row-title {
    font-size: 14px;
    font-weight: 600;
    color: var(--md-on-surface);
  }

  .row-desc {
    margin-top: 3px;
    font-size: 12px;
    line-height: 1.45;
    color: var(--md-on-surface-variant);
  }

  .theme-control {
    display: flex;
    flex: none;
    align-items: center;
    min-height: 28px;
  }

  .row-loading,
  .row-unavailable {
    display: inline-flex;
    align-items: center;
    gap: 7px;
    font-size: 12px;
    color: var(--md-on-surface-variant);
  }

  .row-error {
    margin-top: 8px;
    font-size: 12px;
    color: var(--md-error);
  }

  .theme-divider {
    height: 1px;
    margin: 14px 0;
    background-color: color-mix(in srgb, var(--md-outline-variant) 70%, transparent);
  }

  .pacing-badge {
    display: inline-flex;
    align-items: center;
    flex: none;
    min-height: 28px;
    padding: 5px 12px;
    border: 1px solid color-mix(in srgb, var(--md-outline) 30%, transparent);
    border-radius: 999px;
    background-color: var(--md-surface-container-highest);
    color: var(--md-on-surface-variant);
    font-size: 11px;
    font-weight: 600;
    letter-spacing: 0.01em;

    &.active {
      border-color: transparent;
      background-color: color-mix(in srgb, var(--md-primary) 18%, var(--md-surface-container));
      color: var(--md-primary);
    }

    &.capped {
      border-color: transparent;
      background-color: var(--md-error-container);
      color: var(--md-on-error-container);
    }
  }

  .settings-card {
    padding: 10px 18px 14px;
    border-radius: 34px;
    background-color: color-mix(in srgb, var(--md-surface-container) 92%, transparent);
    border: 1px solid color-mix(in srgb, var(--md-on-surface) 6%, transparent);
  }

  .skeleton-card {
    display: flex;
    flex-direction: column;
    gap: 6px;
    padding: 22px 18px;
  }

  .setting-skeleton {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 16px;
    height: 36px;
  }

  .sk-label {
    width: 34%;
    max-width: 220px;
    height: 10px;
    border-radius: 999px;
    background-color: var(--md-surface-container-highest);
    animation: pulse 1.4s ease-in-out infinite;
  }

  .sk-control {
    width: 74px;
    height: 24px;
    border-radius: 999px;
    background-color: var(--md-surface-container-highest);
    animation: pulse 1.4s ease-in-out infinite;
  }

  .empty-state {
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    gap: 8px;
    padding: 64px 24px;
    text-align: center;
    color: var(--md-on-surface-variant);
  }

  .empty-icon {
    display: flex;
    align-items: center;
    justify-content: center;
    width: 56px;
    height: 56px;
    margin-bottom: 4px;
    border-radius: 26px;
    background-color: var(--md-surface-container-high);

    .mask-icon {
      width: 22px;
      height: 22px;
    }
  }

  .empty-title {
    font-size: 16px;
    font-weight: 500;
    color: var(--md-on-surface);
  }

  .empty-text {
    max-width: 420px;
    font-size: 13px;
    line-height: 1.5;
    overflow-wrap: anywhere;
  }

  .tonal-button {
    margin-top: 10px;
    padding: 10px 22px;
    border: none;
    border-radius: 999px;
    background-color: var(--md-primary);
    color: var(--md-on-primary);
    font-family: inherit;
    font-size: 13px;
    font-weight: 600;
    cursor: pointer;
    transition: background-color 0.2s ease, transform 0.376s var(--ios-bouncy);

    &:hover {
      background-color: var(--accent-hover-color);
    }

    &:active {
      transform: scale(0.95);
      transition-duration: 0.12s;
    }
  }

  @keyframes pulse {
    0%, 100% {
      opacity: 0.45;
    }
    50% {
      opacity: 0.9;
    }
  }

  @keyframes spin {
    to {
      transform: rotate(360deg);
    }
  }
</style>
