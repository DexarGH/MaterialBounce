<script lang="ts">
    import {onMount} from "svelte";
    import dateFormat from "dateformat";
    import {pop, popOut} from "../../../util/motion";
    import {
        editWorld,
        getWorlds,
        openScreen,
        openWorld,
        removeWorld as removeWorldRest
    } from "../../../integration/rest";
    import {REST_BASE} from "../../../integration/host";
    import type {World} from "../../../integration/types";
    import WorldFilterMenu from "./WorldFilterMenu.svelte";

    const allGameModes = ["Survival", "Creative", "Adventure", "Spectator"];
    const allDifficulties = ["Peaceful", "Easy", "Normal", "Hard"];

    let gameModes = [...allGameModes];
    let difficulties = [...allDifficulties];
    let searchQuery = "";
    let worlds: World[] = [];
    let renderedWorlds: World[] = [];
    let selectedName = "";
    let selectedWorld: World | null = null;
    let refreshing = false;
    let searchInput: HTMLInputElement;

    $: renderedWorlds = worlds.filter(world => {
        const mode = capitalize(world.gameMode);
        const difficulty = capitalize(world.difficulty);
        if (!gameModes.includes(mode) || !difficulties.includes(difficulty)) {
            return false;
        }

        const query = searchQuery.trim().toLowerCase();
        if (!query) {
            return true;
        }

        return (world.displayName || world.name).toLowerCase().includes(query)
                || world.name.toLowerCase().includes(query);
    });

    $: selectedWorld = renderedWorlds.find(world => world.name === selectedName)
            ?? renderedWorlds[0]
            ?? null;

    function capitalize(value: string) {
        return value ? value.charAt(0).toUpperCase() + value.slice(1).toLowerCase() : "";
    }

    function worldIcon(world: World) {
        return !world.icon
                ? `${REST_BASE}/api/v1/client/resource?id=minecraft:textures/misc/unknown_server.png`
                : `data:image/png;base64,${world.icon}`;
    }

    function lastPlayedLabel(world: World) {
        if (!world.lastPlayed) {
            return "Never played";
        }
        return dateFormat(new Date(world.lastPlayed), "dd.mm.yyyy HH:MM");
    }

    function isSelected(world: World) {
        return selectedWorld?.name === world.name;
    }

    function clearSearch() {
        searchQuery = "";
        searchInput?.focus();
    }

    function createWorld() {
        openScreen("create_world");
    }

    function backToTitle() {
        openScreen("title");
    }

    function clearFilters() {
        gameModes = [...allGameModes];
        difficulties = [...allDifficulties];
        searchQuery = "";
    }

    function handleWindowKeydown(event: KeyboardEvent) {
        if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "k") {
            event.preventDefault();
            searchInput?.focus();
        }
    }

    async function refreshWorlds() {
        refreshing = true;
        try {
            worlds = await getWorlds();
        } catch (error) {
            console.error("[Singleplayer] Failed to refresh worlds", error);
        } finally {
            refreshing = false;
        }
    }

    async function removeWorld(name: string) {
        try {
            await removeWorldRest(name);
            selectedName = "";
            await refreshWorlds();
        } catch (error) {
            console.error("[Singleplayer] Failed to delete world", error);
        }
    }

    onMount(() => {
        void refreshWorlds();
    });
</script>

<svelte:window on:keydown={handleWindowKeydown}/>

<div class="singleplayer-page">
    <section
            class="singleplayer-shell"
            aria-label="Singleplayer"
            in:pop|global={{y: 18, from: 0.96, duration: 440}}
            out:popOut|global={{y: 12, from: 0.98, duration: 200}}
    >
        <header class="shell-topbar">
            <div class="topbar-heading">
                <h1>Singleplayer</h1>
                <span class="topbar-stats">
                    {worlds.length} {worlds.length === 1 ? "world" : "worlds"}
                </span>
            </div>

            <div class="topbar-actions">
                <WorldFilterMenu title="Game Mode" options={allGameModes} bind:values={gameModes}/>
                <WorldFilterMenu title="Difficulty" options={allDifficulties} bind:values={difficulties}/>

                <button
                        class="tool-button"
                        class:busy={refreshing}
                        onclick={refreshWorlds}
                        disabled={refreshing}
                        type="button"
                >
                    <span class="refresh-glyph" aria-hidden="true">
                        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round">
                            <path d="M19.5 8.5V4.8l-2 2A7.6 7.6 0 0 0 5 9.3"/>
                            <path d="M4.5 15.5v3.7l2-2A7.6 7.6 0 0 0 19 14.7"/>
                        </svg>
                    </span>
                    <span>Refresh</span>
                </button>

                <div class="search-box">
                    <span class="search-icon" aria-hidden="true">
                        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round">
                            <circle cx="10.8" cy="10.8" r="6.6"/>
                            <path d="m15.7 15.7 4.3 4.3"/>
                        </svg>
                    </span>
                    <input
                            bind:this={searchInput}
                            bind:value={searchQuery}
                            placeholder="Search worlds"
                            aria-label="Search worlds"
                            spellcheck="false"
                            type="text"
                    >
                    {#if searchQuery}
                        <button
                                class="search-clear"
                                onclick={clearSearch}
                                aria-label="Clear search"
                                type="button"
                        >
                            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round">
                                <path d="m7 7 10 10M17 7 7 17"/>
                            </svg>
                        </button>
                    {:else}
                        <kbd>Ctrl K</kbd>
                    {/if}
                </div>

                <button
                        class="tool-button create-world"
                        onclick={createWorld}
                        type="button"
                >
                    <span aria-hidden="true">
                        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round">
                            <path d="M12 5v14M5 12h14"/>
                        </svg>
                    </span>
                    <span>Create world</span>
                </button>
            </div>
        </header>

        <div class="shell-body">
            <div class="list-pane">
                <div class="list-scroll" aria-label="Worlds">
                    {#each renderedWorlds as world (world.name)}
                        <button
                                class="world-row"
                                class:selected={isSelected(world)}
                                aria-pressed={isSelected(world)}
                                onclick={() => (selectedName = world.name)}
                                ondblclick={() => openWorld(world.name)}
                                type="button"
                        >
                            <img class="world-icon" src={worldIcon(world)} alt="" draggable="false">

                            <span class="world-main">
                                <span class="world-title-line">
                                    <span class="world-name">{world.displayName || world.name}</span>
                                    {#if world.hardcore}
                                        <span class="chip hardcore">Hardcore</span>
                                    {/if}
                                    {#if world.version}
                                        <span class="chip">{world.version}</span>
                                    {/if}
                                </span>
                                <span class="world-subtitle">
                                    <span class="world-folder">{world.name}</span>
                                    <span class="muted" aria-hidden="true">·</span>
                                    <span class="world-played">{lastPlayedLabel(world)}</span>
                                </span>
                            </span>

                            <span class="world-meta">
                                <span class="meta-block">
                                    <span class="meta-label">Mode</span>
                                    <span class="meta-value">{capitalize(world.gameMode) || "—"}</span>
                                </span>
                                <span class="meta-block">
                                    <span class="meta-label">Difficulty</span>
                                    <span class="meta-value">{capitalize(world.difficulty) || "—"}</span>
                                </span>
                            </span>
                        </button>
                    {:else}
                        <div class="list-empty">
                            <span class="empty-icon" aria-hidden="true">
                                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round">
                                    <path d="M12 3 4.5 7.2v9.6L12 21l7.5-4.2V7.2L12 3Z"/>
                                    <path d="M4.5 7.2 12 11.4l7.5-4.2M12 11.4V21"/>
                                </svg>
                            </span>
                            <strong>{worlds.length === 0 ? "No worlds yet" : "No worlds found"}</strong>
                            <span>
                                {worlds.length === 0
                                    ? "Create your first world to see it here."
                                    : "Try a different search or adjust your filters."}
                            </span>
                            {#if worlds.length === 0}
                                <button class="small-action" onclick={createWorld} type="button">
                                    Create world
                                </button>
                            {:else}
                                <button class="small-action" onclick={clearFilters} type="button">
                                    Clear filters
                                </button>
                            {/if}
                        </div>
                    {/each}
                </div>
            </div>

            <aside class="details-pane" aria-label="World details">
                {#if selectedWorld}
                    {@const world = selectedWorld}
                    <div class="details-scroll">
                        <div class="details-hero">
                            <img class="details-icon" src={worldIcon(world)} alt="" draggable="false">
                            <div class="details-identity">
                                <div class="details-title">{world.displayName || world.name}</div>
                                <div class="details-address">{world.name}</div>
                            </div>
                        </div>

                        <button class="play-button" onclick={() => openWorld(world.name)} type="button">
                            Play world
                        </button>

                        <div class="info-card">
                            <div class="info-row">
                                <span class="info-label">Last played</span>
                                <span class="info-value">{lastPlayedLabel(world)}</span>
                            </div>
                            <div class="info-row">
                                <span class="info-label">Game mode</span>
                                <span class="info-value">{capitalize(world.gameMode) || "—"}</span>
                            </div>
                            <div class="info-row">
                                <span class="info-label">Difficulty</span>
                                <span class="info-value">{capitalize(world.difficulty) || "—"}</span>
                            </div>
                            {#if world.hardcore}
                                <div class="info-row">
                                    <span class="info-label">Hardcore</span>
                                    <span class="info-value">Enabled</span>
                                </div>
                            {/if}
                            <div class="info-row">
                                <span class="info-label">Commands</span>
                                <span class="info-value">{world.commandsAllowed ? "Allowed" : "Disabled"}</span>
                            </div>
                            <div class="info-row">
                                <span class="info-label">Version</span>
                                <span class="info-value">{world.version || "—"}</span>
                            </div>
                        </div>
                    </div>

                    <div class="details-actions">
                        <button class="action-btn" onclick={() => editWorld(world.name)} type="button">
                            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                                <path d="M4.5 19.5h4.2L19 9.2l-4.2-4.2L4.5 15.3v4.2Z"/>
                                <path d="m13.6 6.2 4.2 4.2"/>
                            </svg>
                            <span>Edit</span>
                        </button>
                        <button class="action-btn danger" onclick={() => removeWorld(world.name)} type="button">
                            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                                <path d="M5 7h14M9.5 7V4.8h5V7M7 7l.8 12h8.4L17 7M10.2 10.8v4.8M13.8 10.8v4.8"/>
                            </svg>
                            <span>Delete</span>
                        </button>
                    </div>
                {:else}
                    <div class="details-empty">
                        <span class="empty-icon" aria-hidden="true">
                            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round">
                                <path d="M12 3 4.5 7.2v9.6L12 21l7.5-4.2V7.2L12 3Z"/>
                                <path d="M4.5 7.2 12 11.4l7.5-4.2M12 11.4V21"/>
                            </svg>
                        </span>
                        <strong>{worlds.length === 0 ? "No world selected" : "Nothing to show"}</strong>
                        <span>
                            {worlds.length === 0
                                ? "Create a world to see its details here."
                                : "Adjust your search or filters."}
                        </span>
                    </div>
                {/if}
            </aside>
        </div>
    </section>

    <footer class="singleplayer-footer">
        <div class="footer-spacer"></div>
        <button class="footer-close" onclick={backToTitle} aria-label="Back to title" title="Back" type="button">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round">
                <path d="m7 7 10 10M17 7 7 17"/>
            </svg>
        </button>
        <div class="footer-spacer"></div>
    </footer>
</div>

<style lang="scss">
  .singleplayer-page {
    --shell-width: min(1820px, 100%);
    position: fixed;
    inset: 0;
    z-index: 5;
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    gap: clamp(10px, 1.4vh, 16px);
    padding: clamp(16px, 2.4vh, 30px) clamp(18px, 2.2vw, 48px);
    background-color: color-mix(in srgb, var(--md-scrim) 16%, transparent);
    color: var(--md-on-surface);
  }

  .singleplayer-shell {
    display: flex;
    flex-direction: column;
    width: var(--shell-width);
    flex: 1 1 auto;
    min-height: 0;
    overflow: hidden;
    border-radius: clamp(28px, 2vw, 38px);
    border: 1px solid color-mix(in srgb, var(--md-on-surface) 12%, transparent);
    background:
            radial-gradient(circle at 8% 0%, color-mix(in srgb, var(--md-primary) 10%, transparent), transparent 34%),
            color-mix(in srgb, var(--md-surface-container-low) 86%, transparent);
    box-shadow:
            0 28px 86px rgba(0, 0, 0, 0.52),
            0 10px 26px rgba(0, 0, 0, 0.3),
            inset 0 1px 0 rgba(255, 255, 255, 0.12);
  }

  .shell-topbar {
    position: relative;
    z-index: 5;
    display: flex;
    align-items: center;
    gap: 16px;
    flex: none;
    padding: 18px 22px 18px 28px;
    border-bottom: 1px solid color-mix(in srgb, var(--md-outline-variant) 64%, transparent);
  }

  .topbar-heading {
    display: flex;
    align-items: baseline;
    gap: 10px;
    flex: none;

    h1 {
      font-size: clamp(24px, 1.55vw, 29px);
      font-weight: 600;
      line-height: 1.1;
      letter-spacing: -0.025em;
    }
  }

  .topbar-stats {
    color: var(--md-on-surface-variant);
    font-size: 13px;
    font-weight: 500;
    white-space: nowrap;
  }

  .topbar-actions {
    display: flex;
    align-items: center;
    justify-content: flex-end;
    gap: 8px;
    flex: 1;
    min-width: 0;
  }

  .tool-button {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    gap: 8px;
    height: 44px;
    flex: none;
    padding: 0 16px;
    border-radius: 999px;
    border: 1px solid color-mix(in srgb, var(--md-outline-variant) 72%, transparent);
    background-color: color-mix(in srgb, var(--md-surface-container-high) 62%, transparent);
    color: var(--md-on-surface-variant);
    font-family: inherit;
    font-size: 13px;
    font-weight: 600;
    white-space: nowrap;
    cursor: pointer;
    transition:
            background-color 0.22s ease,
            color 0.22s ease,
            border-color 0.22s ease,
            opacity 0.22s ease;

    span:first-child {
      display: flex;
      width: 15px;
      height: 15px;

      svg {
        width: 100%;
        height: 100%;
      }
    }

    &:hover:not(:disabled) {
      background-color: var(--md-surface-container-highest);
      color: var(--md-on-surface);
    }

    &:active:not(:disabled) {
      transform: scale(0.97);
    }

    &:focus-visible {
      outline: 2px solid var(--md-primary);
      outline-offset: 1px;
    }

    &:disabled {
      cursor: default;
      opacity: 0.7;
    }

    &.busy .refresh-glyph {
      animation: spin 0.9s linear infinite;
    }

    &.create-world {
      border-color: transparent;
      background-color: var(--md-primary-container);
      color: var(--md-on-primary-container);

      &:hover:not(:disabled) {
        background-color: var(--md-secondary-container);
        color: var(--md-on-secondary-container);
      }
    }
  }

  @keyframes spin {
    to {
      transform: rotate(360deg);
    }
  }

  .search-box {
    position: relative;
    display: flex;
    align-items: center;
    gap: 9px;
    width: clamp(170px, 20vw, 290px);
    height: 44px;
    padding: 0 9px 0 15px;
    border-radius: 999px;
    border: 1px solid color-mix(in srgb, var(--md-outline-variant) 72%, transparent);
    background-color: color-mix(in srgb, var(--md-surface-container-high) 62%, transparent);
    transition: border-color 0.2s ease, box-shadow 0.2s ease, background-color 0.2s ease;

    &:focus-within {
      border-color: var(--md-primary);
      background-color: var(--md-surface-container-high);
      box-shadow: 0 0 0 1px var(--md-primary);
    }

    input {
      flex: 1;
      min-width: 0;
      border: none;
      background: transparent;
      color: var(--md-on-surface);
      font-family: inherit;
      font-size: 14px;
      font-weight: 500;
      outline: none;

      &::placeholder {
        color: var(--md-on-surface-variant);
        opacity: 0.8;
      }
    }

    kbd {
      flex: none;
      padding: 3px 7px;
      border-radius: 8px;
      background-color: color-mix(in srgb, var(--md-on-surface) 8%, transparent);
      color: var(--md-on-surface-variant);
      font-family: inherit;
      font-size: 10.5px;
      font-weight: 600;
      white-space: nowrap;
    }
  }

  .search-icon {
    display: flex;
    width: 17px;
    height: 17px;
    flex: none;
    color: var(--md-on-surface-variant);

    svg {
      width: 100%;
      height: 100%;
    }
  }

  .search-clear {
    display: flex;
    align-items: center;
    justify-content: center;
    width: 26px;
    height: 26px;
    flex: none;
    padding: 0;
    border: none;
    border-radius: 50%;
    background-color: transparent;
    color: var(--md-on-surface-variant);
    cursor: pointer;
    transition: background-color 0.18s ease, color 0.18s ease;

    svg {
      width: 14px;
      height: 14px;
    }

    &:hover {
      background-color: var(--md-state-hover);
      color: var(--md-on-surface);
    }
  }

  .shell-body {
    display: grid;
    grid-template-columns: minmax(0, 1fr) clamp(340px, 28%, 420px);
    flex: 1;
    min-height: 0;
  }

  .list-pane {
    display: flex;
    flex-direction: column;
    min-width: 0;
    min-height: 0;
  }

  .list-scroll {
    display: flex;
    flex-direction: column;
    gap: 6px;
    flex: 1;
    min-height: 0;
    overflow-y: auto;
    padding: 16px 16px 12px;
  }

  .world-row {
    display: flex;
    align-items: center;
    gap: 14px;
    width: 100%;
    padding: 11px 14px;
    border: 1px solid transparent;
    border-radius: 22px;
    background-color: transparent;
    color: var(--md-on-surface);
    font-family: inherit;
    text-align: left;
    cursor: pointer;
    transition:
            background-color 0.2s ease,
            border-color 0.2s ease,
            transform 0.28s var(--ios-ease-out);

    &:hover {
      background-color: var(--md-state-hover);
    }

    &:focus-visible {
      outline: 2px solid var(--md-primary);
      outline-offset: 1px;
    }

    &:active {
      transform: scale(0.995);
    }

    &.selected {
      background-color: color-mix(in srgb, var(--md-primary) 15%, transparent);
      border-color: color-mix(in srgb, var(--md-primary) 56%, transparent);

      .world-name {
        color: var(--md-on-surface);
      }
    }
  }

  .world-icon {
    width: 48px;
    height: 48px;
    flex: none;
    border-radius: 14px;
    object-fit: cover;
    background-color: var(--md-surface-container-highest);
    box-shadow: 0 3px 10px rgba(0, 0, 0, 0.24);
  }

  .world-main {
    display: flex;
    flex-direction: column;
    gap: 3px;
    flex: 1;
    min-width: 0;
  }

  .world-title-line {
    display: flex;
    align-items: center;
    gap: 6px;
    min-width: 0;
  }

  .world-name {
    min-width: 0;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
    color: var(--md-on-surface);
    font-size: 16px;
    font-weight: 600;
    line-height: 1.25;
    letter-spacing: -0.01em;
  }

  .chip {
    flex: none;
    padding: 2px 7px;
    border-radius: 999px;
    background-color: color-mix(in srgb, var(--md-on-surface) 9%, transparent);
    color: var(--md-on-surface-variant);
    font-size: 10.5px;
    font-weight: 700;
    line-height: 1.35;
    letter-spacing: 0.02em;
    white-space: nowrap;

    &.hardcore {
      background-color: var(--md-error-container);
      color: var(--md-on-error-container);
    }
  }

  .world-subtitle {
    display: flex;
    align-items: center;
    gap: 6px;
    min-width: 0;
    overflow: hidden;
    white-space: nowrap;
    color: var(--md-on-surface-variant);
    font-size: 13.5px;
    line-height: 1.35;
  }

  .world-folder {
    min-width: 0;
    overflow: hidden;
    text-overflow: ellipsis;
    font-weight: 500;
  }

  .world-played {
    flex: none;
  }

  .muted {
    flex: none;
    color: var(--md-on-surface-variant);
    opacity: 0.8;
  }

  .world-meta {
    display: flex;
    align-items: center;
    gap: 16px;
    flex: none;
    padding-left: 6px;
  }

  .meta-block {
    display: flex;
    flex-direction: column;
    align-items: flex-end;
    gap: 3px;
    min-width: 76px;
  }

  .meta-label {
    color: color-mix(in srgb, var(--md-on-surface-variant) 78%, transparent);
    font-size: 10px;
    font-weight: 700;
    letter-spacing: 0.09em;
    text-transform: uppercase;
  }

  .meta-value {
    display: inline-flex;
    align-items: center;
    gap: 6px;
    color: var(--md-on-surface);
    font-size: 13px;
    font-weight: 600;
    font-variant-numeric: tabular-nums;
    white-space: nowrap;
  }

  .list-empty {
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    gap: 7px;
    flex: 1;
    min-height: 220px;
    padding: 28px;
    text-align: center;
    color: var(--md-on-surface-variant);

    strong {
      color: var(--md-on-surface);
      font-size: 15px;
      font-weight: 600;
    }

    span:not(.empty-icon) {
      max-width: 300px;
      font-size: 12px;
      line-height: 1.45;
    }
  }

  .empty-icon {
    display: flex;
    align-items: center;
    justify-content: center;
    width: 58px;
    height: 58px;
    margin-bottom: 4px;
    border-radius: 20px;
    background-color: var(--md-secondary-container);
    color: var(--md-on-secondary-container);

    svg {
      width: 27px;
      height: 27px;
    }
  }

  .small-action {
    margin-top: 6px;
    padding: 8px 16px;
    border: none;
    border-radius: 999px;
    background-color: var(--md-primary);
    color: var(--md-on-primary);
    font-family: inherit;
    font-size: 12px;
    font-weight: 700;
    cursor: pointer;
    transition: background-color 0.2s ease, transform 0.2s ease;

    &:hover {
      background-color: var(--accent-hover-color);
    }

    &:active {
      transform: scale(0.96);
    }

    &:focus-visible {
      outline: 2px solid var(--md-primary);
      outline-offset: 2px;
    }
  }

  .details-pane {
    display: flex;
    flex-direction: column;
    min-width: 0;
    min-height: 0;
    border-left: 1px solid color-mix(in srgb, var(--md-outline-variant) 64%, transparent);
    background-color: color-mix(in srgb, var(--md-surface-container) 42%, transparent);
  }

  .details-scroll {
    display: flex;
    flex-direction: column;
    gap: 14px;
    flex: 1;
    min-height: 0;
    overflow-y: auto;
    padding: 20px 20px 14px;
  }

  .details-hero {
    display: flex;
    align-items: center;
    gap: 12px;
    min-width: 0;
  }

  .details-icon {
    width: 64px;
    height: 64px;
    flex: none;
    border-radius: 20px;
    object-fit: cover;
    background-color: var(--md-surface-container-highest);
    box-shadow: 0 5px 16px rgba(0, 0, 0, 0.28);
  }

  .details-identity {
    display: flex;
    flex-direction: column;
    gap: 3px;
    min-width: 0;
  }

  .details-title {
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
    color: var(--md-on-surface);
    font-size: 21px;
    font-weight: 600;
    line-height: 1.2;
    letter-spacing: -0.02em;
  }

  .details-address {
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
    color: var(--md-on-surface-variant);
    font-size: 12.5px;
    font-weight: 500;
  }

  .play-button {
    width: 100%;
    height: 48px;
    flex: none;
    border: none;
    border-radius: 999px;
    background-color: var(--md-primary);
    color: var(--md-on-primary);
    font-family: inherit;
    font-size: 15px;
    font-weight: 700;
    letter-spacing: 0.01em;
    cursor: pointer;
    box-shadow: 0 8px 20px color-mix(in srgb, var(--md-primary) 26%, transparent);
    transition:
            background-color 0.22s ease,
            box-shadow 0.22s ease,
            transform 0.28s var(--ios-ease-out);

    &:hover {
      background-color: var(--accent-hover-color);
      box-shadow: 0 10px 24px color-mix(in srgb, var(--md-primary) 34%, transparent);
      transform: translateY(-1px);
    }

    &:active {
      transform: scale(0.98);
      transition-duration: 0.12s;
    }

    &:focus-visible {
      outline: 2px solid var(--md-primary);
      outline-offset: 2px;
    }
  }

  .info-card {
    overflow: hidden;
    flex: none;
    border-radius: 24px;
    border: 1px solid color-mix(in srgb, var(--md-outline-variant) 66%, transparent);
    background-color: color-mix(in srgb, var(--md-surface-container-high) 66%, transparent);
  }

  .info-row {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 12px;
    padding: 10px 16px;
    border-bottom: 1px solid color-mix(in srgb, var(--md-outline-variant) 42%, transparent);
    font-size: 13px;

    &:last-child {
      border-bottom: none;
    }
  }

  .info-label {
    flex: none;
    color: var(--md-on-surface-variant);
    font-weight: 500;
  }

  .info-value {
    min-width: 0;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
    color: var(--md-on-surface);
    font-weight: 600;
    text-align: right;
    font-variant-numeric: tabular-nums;
  }

  .details-actions {
    display: flex;
    align-items: center;
    gap: 8px;
    flex: none;
    padding: 12px 16px 14px;
    border-top: 1px solid color-mix(in srgb, var(--md-outline-variant) 58%, transparent);
  }

  .action-btn {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    gap: 6px;
    height: 38px;
    flex: 1;
    padding: 0 10px;
    border-radius: 999px;
    border: 1px solid color-mix(in srgb, var(--md-outline-variant) 72%, transparent);
    background-color: transparent;
    color: var(--md-on-surface-variant);
    font-family: inherit;
    font-size: 12.5px;
    font-weight: 600;
    white-space: nowrap;
    cursor: pointer;
    transition: background-color 0.2s ease, color 0.2s ease, opacity 0.2s ease;

    svg {
      width: 15px;
      height: 15px;
      flex: none;
    }

    &:hover:not(:disabled) {
      background-color: var(--md-surface-container-high);
      color: var(--md-on-surface);
    }

    &:focus-visible {
      outline: 2px solid var(--md-primary);
      outline-offset: 1px;
    }

    &.danger:not(:disabled) {
      color: var(--md-error);
    }

    &.danger:hover:not(:disabled) {
      background-color: var(--md-error-container);
      color: var(--md-on-error-container);
    }
  }

  .details-empty {
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    gap: 7px;
    flex: 1;
    padding: 26px;
    text-align: center;
    color: var(--md-on-surface-variant);

    strong {
      color: var(--md-on-surface);
      font-size: 15px;
      font-weight: 600;
    }

    span:not(.empty-icon) {
      max-width: 240px;
      font-size: 12px;
      line-height: 1.45;
    }
  }

  .singleplayer-footer {
    display: grid;
    grid-template-columns: 1fr auto 1fr;
    align-items: center;
    gap: 10px;
    width: var(--shell-width);
    flex: none;
  }

  .footer-close {
    display: flex;
    align-items: center;
    justify-content: center;
    width: 46px;
    height: 46px;
    padding: 0;
    border-radius: 50%;
    border: 1px solid color-mix(in srgb, var(--md-on-surface) 10%, transparent);
    background-color: color-mix(in srgb, var(--md-surface-container-high) 80%, transparent);
    color: var(--md-on-surface-variant);
    cursor: pointer;
    transition:
            background-color 0.2s ease,
            color 0.2s ease,
            transform 0.376s var(--ios-bouncy);

    svg {
      width: 19px;
      height: 19px;
    }

    &:hover {
      background-color: var(--md-secondary-container);
      color: var(--md-on-secondary-container);
      transform: rotate(90deg);
    }

    &:active {
      transform: scale(0.9);
      transition-duration: 0.12s;
    }

    &:focus-visible {
      outline: 2px solid var(--md-primary);
      outline-offset: 2px;
    }
  }

  .footer-spacer {
    min-width: 0;
  }

  @media (max-width: 1080px) {
    .shell-topbar {
      gap: 10px;
      padding: 14px 16px;
    }

    .topbar-stats {
      display: none;
    }

    .search-box {
      width: clamp(150px, 20vw, 230px);
    }

    .list-scroll {
      padding: 12px;
    }

    .details-scroll {
      padding: 16px 14px 10px;
    }

    .details-actions {
      padding: 10px 12px 12px;
    }
  }

  @media (max-width: 1000px) {
    .shell-topbar {
      flex-wrap: wrap;
    }

    .topbar-heading {
      flex: 1 1 100%;
    }

    .topbar-actions {
      flex: 1 1 100%;
      justify-content: flex-start;
      flex-wrap: wrap;
    }

    .search-box {
      flex: 1 1 180px;
      width: auto;
    }
  }

  @media (max-width: 900px) {
    .world-meta {
      display: none;
    }
  }
</style>
