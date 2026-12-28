<script lang="ts">
    import type {ConfigurableSetting, Module, ModuleCategory} from "../../integration/types";
    import GenericSetting from "./setting/common/GenericSetting.svelte";
    import {onMount} from "svelte";
    import {fade} from "svelte/transition";
    import {slide, slideOut} from "../../util/motion";
    import {
        getCategories,
        getModules,
        getModuleSettings,
        setModuleEnabled,
        setModuleSettings
    } from "../../integration/rest";
    import {listen} from "../../integration/ws";
    import type {ModuleToggleEvent} from "../../integration/events";
    import {escapeLayer} from "../../integration/escape";
    import {convertToSpacedString, spaceSeperatedNames} from "../../theme/theme_config";
    import {setItem} from "../../integration/persistent_storage";
    import {assetUrl} from "../../integration/util";

    interface BrowserCategory {
        name: string;
        icon: string | null;
        maskIcon: string;
        count: number;
    }

    const CATEGORY_KEY = "clickgui.browser.category";
    const KNOWN_CATEGORY_ICONS = new Set(["client", "combat", "exploit", "fun", "misc", "movement", "player", "render", "world"]);

    function localCategoryIcon(name: string) {
        const key = name.toLowerCase();
        return `img/clickgui/icon-${KNOWN_CATEGORY_ICONS.has(key) ? key : "client"}.svg`;
    }

    function displayName(name: string) {
        return $spaceSeperatedNames ? convertToSpacedString(name) : name;
    }

    function groupByCategory(modules: Module[]): Record<string, Module[]> {
        const grouped: Record<string, Module[]> = {};
        for (const module of modules) {
            (grouped[module.category] ??= []).push(module);
        }
        return grouped;
    }

    let modules = $state<Module[]>([]);
    let categories = $state<BrowserCategory[]>([]);
    let loading = $state(true);
    let loadError = $state<string | null>(null);
    let selectedCategory = $state<string | null>(null);
    let searchQuery = $state("");

    let selectedModuleName = $state<string | null>(null);
    let sheetSettings = $state<ConfigurableSetting | null>(null);
    let sheetLoading = $state(false);
    let sheetError = $state<string | null>(null);
    let settingsRequest = 0;

    const activeCategory = $derived(categories.find(category => category.name === selectedCategory) ?? categories[0] ?? null);
    const query = $derived(searchQuery.trim().toLowerCase());
    const visibleModules = $derived.by(() => {
        if (query) {
            return modules.filter(module =>
                module.name.toLowerCase().includes(query)
                || convertToSpacedString(module.name).toLowerCase().includes(query)
                || module.aliases?.some(alias => alias.toLowerCase().includes(query))
            );
        }

        if (!activeCategory) {
            return [];
        }

        return modules.filter(module => module.category === activeCategory.name);
    });
    const enabledCount = $derived(modules.filter(module => module.enabled).length);
    const selectedModule = $derived(modules.find(module => module.name === selectedModuleName) ?? null);

    async function loadModules() {
        loading = true;
        loadError = null;

        try {
            const [loadedModules, loadedCategories] = await Promise.all([
                getModules(),
                getCategories().catch(() => [] as ModuleCategory[])
            ]);

            modules = loadedModules;

            const grouped = groupByCategory(loadedModules);
            const categoryNames: string[] = [];
            const addCategory = (name: string) => {
                if (grouped[name]?.length && !categoryNames.includes(name)) {
                    categoryNames.push(name);
                }
            };

            loadedCategories.forEach(category => addCategory(category.name));
            Object.keys(grouped).forEach(addCategory);

            categories = categoryNames.map(name => ({
                name,
                icon: loadedCategories.find(category => category.name === name)?.icon ?? null,
                maskIcon: localCategoryIcon(name),
                count: grouped[name]?.length ?? 0
            }));

            let storedCategory: string | null = null;
            try {
                storedCategory = localStorage.getItem(CATEGORY_KEY);
            } catch {
                // Persistent storage is optional.
            }

            if (storedCategory && categories.some(category => category.name === storedCategory)) {
                selectedCategory = storedCategory;
            } else if (!selectedCategory || !categories.some(category => category.name === selectedCategory)) {
                selectedCategory = categories[0]?.name ?? null;
            }
        } catch (error) {
            console.error("[ClickGUI] Failed to load modules", error);
            loadError = error instanceof Error ? error.message : "Failed to load modules";
        } finally {
            loading = false;
        }
    }

    function selectCategory(name: string) {
        selectedCategory = name;
        searchQuery = "";
        void setItem(CATEGORY_KEY, name);
    }

    function toggleModule(module: Module) {
        setModuleEnabled(module.name, !module.enabled).catch(error => {
            console.error("[ClickGUI] Failed to toggle module", error);
        });
    }

    async function loadSettings(name: string) {
        const request = ++settingsRequest;
        sheetLoading = true;
        sheetError = null;
        sheetSettings = null;

        try {
            const settings = await getModuleSettings(name);
            if (request !== settingsRequest) {
                return;
            }
            sheetSettings = settings;
        } catch (error) {
            if (request !== settingsRequest) {
                return;
            }
            console.error("[ClickGUI] Failed to load module settings", error);
            sheetError = error instanceof Error ? error.message : "Failed to load settings";
        } finally {
            if (request === settingsRequest) {
                sheetLoading = false;
            }
        }
    }

    function openSettings(module: Module) {
        selectedModuleName = module.name;
        void loadSettings(module.name);
    }

    function closeSettings() {
        selectedModuleName = null;
        sheetSettings = null;
        sheetError = null;
        settingsRequest++;
    }

    async function updateModuleSettings() {
        const module = selectedModule;
        const settings = sheetSettings;
        if (!module || !settings) {
            return;
        }

        try {
            await setModuleSettings(module.name, $state.snapshot(settings) as ConfigurableSetting);
            const refreshed = await getModuleSettings(module.name);
            if (selectedModuleName === module.name) {
                sheetSettings = refreshed;
            }
        } catch (error) {
            console.error("[ClickGUI] Failed to save module settings", error);
            sheetError = error instanceof Error ? error.message : "Failed to save settings";
        }
    }

    const sheetLayer = escapeLayer(closeSettings);
    $effect(() => sheetLayer.setOpen(selectedModuleName !== null));

    listen("moduleToggle", (event: ModuleToggleEvent) => {
        modules = modules.map(module => module.name === event.moduleName
            ? {...module, enabled: event.enabled}
            : module);
    });

    onMount(() => {
        void loadModules();
    });
</script>

<div class="clickgui-page">
    <div class="module-browser">
        <aside class="category-rail" aria-label="Module categories">
            <div class="rail-title">Categories</div>

            {#if loading}
                {#each Array(7) as _, index (index)}
                    <div class="category-skeleton" aria-hidden="true"></div>
                {/each}
            {:else}
                {#each categories as category (category.name)}
                    <button
                            class="category-item"
                            class:active={!query && activeCategory?.name === category.name}
                            onclick={() => selectCategory(category.name)}
                            title={category.name}
                            type="button"
                    >
                        <span class="cat-icon-wrap">
                            {#if category.icon}
                                <img class="cat-icon-img" src={category.icon} alt=""/>
                            {:else}
                                <span class="cat-icon-mask" style={`--icon: url('${assetUrl(category.maskIcon)}')`}></span>
                            {/if}
                        </span>
                        <span class="cat-name">{displayName(category.name)}</span>
                        <span class="cat-count">{category.count}</span>
                    </button>
                {/each}
            {/if}

            {#if !loading && modules.length > 0}
                <div class="rail-foot">
                    <span class="rail-dot"></span>
                    {enabledCount} / {modules.length} active
                </div>
            {/if}
        </aside>

        <section class="module-area">
            <header class="area-head">
                <div class="area-title">
                    <h1>{query ? "Search results" : (activeCategory ? displayName(activeCategory.name) : "Modules")}</h1>
                    <span class="area-sub">
                        {visibleModules.length} {visibleModules.length === 1 ? "module" : "modules"}{#if query} for "{searchQuery.trim()}"{/if}
                    </span>
                </div>

                <label class="search-box">
                    <span class="search-icon" aria-hidden="true"></span>
                    <input
                            type="search"
                            placeholder="Search modules..."
                            aria-label="Search modules"
                            autocomplete="off"
                            spellcheck="false"
                            bind:value={searchQuery}
                    >
                    {#if searchQuery}
                        <button
                                class="search-clear"
                                aria-label="Clear search"
                                onclick={() => (searchQuery = "")}
                                type="button"
                        >
                            <span class="mask-icon" style={`--icon: url('${assetUrl("img/menu/icon-close.svg")}')`}></span>
                        </button>
                    {/if}
                </label>
            </header>

            <div class="modules-scroll">
                {#if loading}
                    <div class="module-grid" aria-hidden="true">
                        {#each Array(9) as _, index (index)}
                            <div class="module-card skeleton">
                                <span class="sk-lines">
                                    <span class="sk-name"></span>
                                    <span class="sk-state"></span>
                                </span>
                                <span class="sk-switch"></span>
                            </div>
                        {/each}
                    </div>
                {:else if loadError}
                    <div class="empty-state">
                        <div class="empty-icon">
                            <span class="mask-icon" style={`--icon: url('${assetUrl("img/menu/icon-close.svg")}')`}></span>
                        </div>
                        <div class="empty-title">Could not load modules</div>
                        <div class="empty-text">{loadError}</div>
                        <button class="tonal-button" onclick={() => loadModules()} type="button">Try again</button>
                    </div>
                {:else if visibleModules.length === 0}
                    <div class="empty-state">
                        <div class="empty-icon">
                            <span class="mask-icon" style={`--icon: url('${assetUrl("img/menu/icon-search.svg")}')`}></span>
                        </div>
                        <div class="empty-title">{query ? "No modules found" : "Nothing here yet"}</div>
                        <div class="empty-text">
                            {query ? "Try a different name or alias." : "This category has no modules."}
                        </div>
                    </div>
                {:else}
                    <div class="module-grid">
                        {#each visibleModules as module (module.name)}
                            <div
                                    class="module-card"
                                    class:enabled={module.enabled}
                                    role="group"
                                    oncontextmenu={(event) => {
                                        event.preventDefault();
                                        openSettings(module);
                                    }}
                            >
                                <button
                                        class="module-main"
                                        onclick={() => toggleModule(module)}
                                        aria-pressed={module.enabled}
                                        title={module.description}
                                        type="button"
                                >
                                    <span class="module-name">{displayName(module.name)}</span>
                                    <span class="module-state">{module.enabled ? "Enabled" : "Disabled"}</span>
                                </button>

                                <div class="module-actions">
                                    <button
                                            class="icon-btn"
                                            aria-label="Settings for {module.name}"
                                            title="Module settings"
                                            onclick={() => openSettings(module)}
                                            type="button"
                                    >
                                        <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
                                            <path d="M19.14 12.94c.04-.3.06-.61.06-.94s-.02-.64-.07-.94l2.03-1.58a.49.49 0 00.12-.61l-1.92-3.32a.49.49 0 00-.59-.22l-2.39.96a7.03 7.03 0 00-1.62-.94l-.36-2.54a.48.48 0 00-.48-.41h-3.84c-.24 0-.43.17-.47.41l-.36 2.54c-.59.24-1.13.57-1.62.94l-2.39-.96a.49.49 0 00-.59.22L2.74 8.87c-.12.21-.08.47.12.61l2.03 1.58c-.05.3-.09.63-.09.94s.02.64.07.94l-2.03 1.58a.49.49 0 00-.12.61l1.92 3.32c.12.22.37.29.59.22l2.39-.96c.5.38 1.03.7 1.62.94l.36 2.54c.05.24.24.41.48.41h3.84c.24 0 .44-.17.47-.41l.36-2.54c.59-.24 1.13-.56 1.62-.94l2.39.96c.22.08.47 0 .59-.22l1.92-3.32c.12-.22.07-.47-.12-.61l-2.01-1.58zM12 15.6A3.6 3.6 0 1112 8.4a3.6 3.6 0 010 7.2z"/>
                                        </svg>
                                    </button>

                                    <button
                                            class="m3-switch"
                                            class:on={module.enabled}
                                            role="switch"
                                            aria-checked={module.enabled}
                                            aria-label="Toggle {module.name}"
                                            onclick={() => toggleModule(module)}
                                            type="button"
                                    >
                                        <span class="switch-thumb"></span>
                                    </button>
                                </div>
                            </div>
                        {/each}
                    </div>
                {/if}
            </div>
        </section>
    </div>

    {#if selectedModule}
        <button
                class="sheet-backdrop"
                aria-label="Close module settings"
                onclick={closeSettings}
                transition:fade|global={{duration: 140}}
                type="button"
        ></button>

        <aside class="settings-sheet" in:slide|global={{x: 36, duration: 400}} out:slideOut|global={{x: 28, duration: 180}} aria-label="{selectedModule.name} settings">
            <header class="sheet-header">
                <div class="sheet-title-row">
                    <div class="sheet-titles">
                        <span class="sheet-category">{displayName(selectedModule.category)}</span>
                        <h2>{displayName(selectedModule.name)}</h2>
                    </div>

                    <button class="sheet-close" aria-label="Close" onclick={closeSettings} type="button">
                        <span class="mask-icon" style={`--icon: url('${assetUrl("img/menu/icon-close.svg")}')`}></span>
                    </button>
                </div>

                {#if selectedModule.description}
                    <p class="sheet-description">{selectedModule.description}</p>
                {/if}

                {#if selectedModule.aliases?.length}
                    <div class="sheet-aliases">
                        {#each selectedModule.aliases as alias (alias)}
                            <span class="alias-chip">{alias}</span>
                        {/each}
                    </div>
                {/if}

                <div class="sheet-controls">
                    <span class="sheet-toggle-label">{selectedModule.enabled ? "Module enabled" : "Module disabled"}</span>
                    <button
                            class="m3-switch"
                            class:on={selectedModule.enabled}
                            role="switch"
                            aria-checked={selectedModule.enabled}
                            aria-label="Toggle {selectedModule.name}"
                            onclick={() => toggleModule(selectedModule)}
                            type="button"
                    >
                        <span class="switch-thumb"></span>
                    </button>
                </div>
            </header>

            <div class="sheet-body">
                {#if sheetError}
                    <div class="sheet-error">{sheetError}</div>
                {/if}

                {#if sheetLoading}
                    <div class="sheet-loading">
                        <span class="spinner"></span>
                        Loading settings...
                    </div>
                {:else if sheetSettings && sheetSettings.value.length > 0}
                    <div class="sheet-settings">
                        {#each sheetSettings.value as _, index (sheetSettings.value[index].name)}
                            <GenericSetting
                                    path={`clickgui.${selectedModule.name}`}
                                    bind:setting={sheetSettings.value[index]}
                                    on:change={updateModuleSettings}
                            />
                        {/each}
                    </div>
                {:else if !sheetError}
                    <div class="sheet-loading">No settings available for this module.</div>
                {/if}
            </div>
        </aside>
    {/if}
</div>

<style lang="scss">
  .clickgui-page {
    position: absolute;
    inset: 0;
    padding: 28px 26px;
    display: flex;
    flex-direction: column;
    color: var(--md-on-surface);
  }

  .module-browser {
    flex: 1;
    min-height: 0;
    display: grid;
    grid-template-columns: 232px minmax(0, 1fr);
    gap: 18px;
  }

  .category-rail {
    display: flex;
    flex-direction: column;
    gap: 2px;
    padding: 12px 10px;
    border-radius: 34px;
    background-color: color-mix(in srgb, var(--md-surface-container) 92%, transparent);
    border: 1px solid color-mix(in srgb, var(--md-on-surface) 7%, transparent);
    overflow-y: auto;
  }

  .rail-title {
    padding: 6px 14px 10px;
    font-size: 11px;
    font-weight: 600;
    letter-spacing: 0.08em;
    text-transform: uppercase;
    color: var(--md-on-surface-variant);
  }

  .category-item {
    display: flex;
    align-items: center;
    gap: 10px;
    flex: 0 0 auto;
    width: 100%;
    padding: 10px 12px;
    border: none;
    border-radius: 999px;
    background: transparent;
    color: var(--md-on-surface-variant);
    font-family: inherit;
    font-size: 14px;
    font-weight: 500;
    text-align: left;
    cursor: pointer;
    transition: background-color 0.15s ease, color 0.15s ease;

    &:hover {
      background-color: var(--md-state-hover);
      color: var(--md-on-surface);
    }

    &.active {
      background-color: var(--md-secondary-container);
      color: var(--md-on-secondary-container);

      .cat-count {
        opacity: 0.8;
      }
    }
  }

  .cat-icon-wrap {
    display: flex;
    align-items: center;
    justify-content: center;
    flex: 0 0 22px;
    width: 22px;
    height: 22px;
  }

  .cat-icon-mask {
    display: block;
    width: 20px;
    height: 20px;
    background-color: currentColor;
    -webkit-mask: var(--icon) center / contain no-repeat;
    mask: var(--icon) center / contain no-repeat;
  }

  .cat-icon-img {
    display: block;
    max-width: 20px;
    max-height: 20px;
  }

  .cat-name {
    flex: 1;
    min-width: 0;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  .cat-count {
    flex: none;
    font-size: 11px;
    opacity: 0.6;
    font-variant-numeric: tabular-nums;
  }

  .rail-foot {
    display: flex;
    align-items: center;
    gap: 8px;
    flex: 0 0 auto;
    margin-top: auto;
    padding: 12px 14px 4px;
    border-top: 1px solid color-mix(in srgb, var(--md-outline-variant) 55%, transparent);
    font-size: 11px;
    font-weight: 500;
    color: var(--md-on-surface-variant);
    white-space: nowrap;
  }

  .rail-dot {
    width: 6px;
    height: 6px;
    border-radius: 50%;
    background-color: var(--md-primary);
    box-shadow: 0 0 10px var(--md-primary);
  }

  .category-skeleton {
    height: 40px;
    margin: 2px 0;
    border-radius: 999px;
    background-color: var(--md-surface-container-high);
    animation: pulse 1.4s ease-in-out infinite;
  }

  .module-area {
    display: flex;
    flex-direction: column;
    min-width: 0;
    min-height: 0;
    gap: 14px;
  }

  .area-head {
    display: flex;
    align-items: flex-end;
    justify-content: space-between;
    gap: 16px;
    padding: 0 4px;
  }

  .area-title {
    min-width: 0;

    h1 {
      font-size: 26px;
      font-weight: 500;
      letter-spacing: -0.02em;
      line-height: 1.15;
      color: var(--md-on-surface);
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
    }
  }

  .area-sub {
    display: block;
    margin-top: 4px;
    font-size: 12px;
    color: var(--md-on-surface-variant);
  }

  .search-box {
    display: flex;
    align-items: center;
    gap: 8px;
    flex: 0 1 340px;
    min-width: 200px;
    height: 44px;
    padding: 0 8px 0 14px;
    border-radius: 999px;
    background-color: color-mix(in srgb, var(--md-surface-container-high) 92%, transparent);
    border: 1px solid var(--md-outline-variant);
    transition: border-color 0.15s ease, background-color 0.15s ease;

    &:focus-within {
      border-color: var(--md-primary);
      background-color: var(--md-surface-container-highest);
    }

    input {
      flex: 1;
      min-width: 0;
      border: none;
      outline: none;
      background: transparent;
      color: var(--md-on-surface);
      font-family: inherit;
      font-size: 13px;

      &::placeholder {
        color: var(--md-on-surface-variant);
      }

      &::-webkit-search-cancel-button,
      &::-webkit-search-decoration {
        display: none;
      }
    }
  }

  .search-icon {
    flex: none;
    width: 18px;
    height: 18px;
    background-color: var(--md-on-surface-variant);
    -webkit-mask: url("/img/menu/icon-search.svg") center / contain no-repeat;
    mask: url("/img/menu/icon-search.svg") center / contain no-repeat;
  }

  .search-clear {
    display: flex;
    align-items: center;
    justify-content: center;
    flex: 0 0 28px;
    width: 28px;
    height: 28px;
    border: none;
    border-radius: 50%;
    background: transparent;
    color: var(--md-on-surface-variant);
    cursor: pointer;
    transition: background-color 0.15s ease;

    &:hover {
      background-color: var(--md-state-hover);
      color: var(--md-on-surface);
    }

    .mask-icon {
      width: 13px;
      height: 13px;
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

  .modules-scroll {
    flex: 1;
    min-height: 0;
    overflow-y: auto;
    padding: 2px 6px 8px 2px;
  }

  .module-grid {
    display: grid;
    grid-template-columns: repeat(3, minmax(0, 1fr));
    gap: 12px;
    align-content: start;
  }

  .module-card {
    display: flex;
    align-items: center;
    gap: 6px;
    min-width: 0;
    min-height: 68px;
    padding: 12px 12px 12px 16px;
    border-radius: 26px;
    background-color: color-mix(in srgb, var(--md-surface-container) 92%, transparent);
    border: 1px solid color-mix(in srgb, var(--md-on-surface) 6%, transparent);
    transition: background-color 0.25s ease, border-color 0.25s ease, transform 0.376s var(--ios-bouncy), box-shadow 0.3s ease;

    &:hover {
      background-color: color-mix(in srgb, var(--md-surface-container-high) 94%, transparent);
      transform: translateY(-2px);
      box-shadow: var(--md-elevation-1);
    }

    &:active {
      transform: translateY(0) scale(0.985);
    }

    &.enabled {
      background-color: color-mix(in srgb, var(--accent-color) 15%, var(--md-surface-container));
      border-color: color-mix(in srgb, var(--accent-color) 42%, transparent);

      &:hover {
        background-color: color-mix(in srgb, var(--accent-color) 19%, var(--md-surface-container));
      }

      .module-state {
        color: color-mix(in srgb, var(--accent-color) 82%, white);
      }
    }
  }

  .module-main {
    flex: 1;
    min-width: 0;
    display: flex;
    flex-direction: column;
    align-items: flex-start;
    gap: 3px;
    padding: 0;
    border: none;
    background: transparent;
    color: var(--md-on-surface);
    font-family: inherit;
    text-align: left;
    cursor: pointer;
  }

  .module-name {
    max-width: 100%;
    font-size: 14px;
    font-weight: 500;
    line-height: 1.25;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  .module-state {
    font-size: 11px;
    font-weight: 500;
    letter-spacing: 0.02em;
    color: var(--md-on-surface-variant);
    transition: color 0.18s ease;
  }

  .module-actions {
    display: flex;
    align-items: center;
    gap: 4px;
    flex: none;
  }

  .icon-btn {
    display: flex;
    align-items: center;
    justify-content: center;
    width: 34px;
    height: 34px;
    border: none;
    border-radius: 50%;
    background: transparent;
    color: var(--md-on-surface-variant);
    cursor: pointer;
    transition: background-color 0.2s ease, color 0.2s ease, transform 0.376s var(--ios-bouncy);

    &:hover {
      background-color: var(--md-state-hover);
      color: var(--md-on-surface);

      svg {
        transform: rotate(24deg) scale(1.08);
      }
    }

    &:active {
      transform: scale(0.88);
      transition-duration: 0.12s;
    }

    svg {
      display: block;
      width: 18px;
      height: 18px;
      transition: transform 0.376s var(--ios-bouncy);
    }
  }

  .m3-switch {
    position: relative;
    flex: none;
    width: 50px;
    height: 30px;
    padding: 0;
    border: 2px solid var(--md-outline);
    border-radius: 999px;
    background-color: var(--md-surface-container-highest);
    cursor: pointer;
    transition: background-color 0.3s var(--ios-ease), border-color 0.3s var(--ios-ease);

    &:hover .switch-thumb {
      box-shadow: 0 0 0 8px color-mix(in srgb, var(--md-outline) 14%, transparent);
    }

    &.on {
      border-color: var(--md-primary);
      background-color: var(--md-primary);

      .switch-thumb {
        left: 21px;
        width: 22px;
        height: 22px;
        background-color: var(--md-on-primary);
      }

      &:hover .switch-thumb {
        box-shadow: 0 0 0 8px color-mix(in srgb, var(--md-primary) 16%, transparent);
      }
    }
  }

  .switch-thumb {
    position: absolute;
    top: 50%;
    left: 5px;
    width: 16px;
    height: 16px;
    border-radius: 50%;
    background-color: var(--md-outline);
    transform: translateY(-50%);
    transition: left 0.376s var(--ios-spring),
      width 0.3s var(--ios-ease),
      height 0.3s var(--ios-ease),
      background-color 0.25s ease,
      box-shadow 0.25s ease;
  }

  .module-card.skeleton {
    justify-content: space-between;
  }

  .sk-lines {
    display: flex;
    flex-direction: column;
    gap: 7px;
    flex: 1;
  }

  .sk-name {
    display: block;
    width: 62%;
    height: 11px;
    border-radius: 999px;
    background-color: var(--md-surface-container-highest);
    animation: pulse 1.4s ease-in-out infinite;
  }

  .sk-state {
    display: block;
    width: 38%;
    height: 8px;
    border-radius: 999px;
    background-color: var(--md-surface-container-highest);
    animation: pulse 1.4s ease-in-out infinite;
  }

  .sk-switch {
    display: block;
    flex: none;
    width: 50px;
    height: 30px;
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
    color: var(--md-on-surface-variant);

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
    font-size: 13px;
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
    transition: background-color 0.15s ease, box-shadow 0.15s ease;

    &:hover {
      background-color: var(--accent-hover-color);
    }
  }

  .sheet-backdrop {
    position: fixed;
    inset: 0;
    z-index: 1900;
    padding: 0;
    border: none;
    background-color: color-mix(in srgb, black 42%, transparent);
    cursor: default;
  }

  .settings-sheet {
    position: fixed;
    top: 16px;
    right: 16px;
    bottom: 16px;
    z-index: 2000;
    width: min(420px, calc(100% - 32px));
    display: flex;
    flex-direction: column;
    border-radius: 32px;
    background-color: color-mix(in srgb, var(--md-surface-container-high) 92%, transparent);
    border: 1px solid color-mix(in srgb, var(--md-on-surface) 10%, transparent);
    box-shadow: var(--md-elevation-3), inset 0 1px 0 rgba(255, 255, 255, 0.1);
    overflow: hidden;
    color: var(--md-on-surface);
  }

  .sheet-header {
    display: flex;
    flex-direction: column;
    gap: 10px;
    flex: none;
    padding: 22px 22px 16px;
    border-bottom: 1px solid color-mix(in srgb, var(--md-outline-variant) 55%, transparent);
  }

  .sheet-title-row {
    display: flex;
    align-items: flex-start;
    justify-content: space-between;
    gap: 12px;
  }

  .sheet-titles {
    min-width: 0;

    h2 {
      font-size: 24px;
      font-weight: 500;
      letter-spacing: -0.02em;
      line-height: 1.15;
      overflow-wrap: anywhere;
    }
  }

  .sheet-category {
    display: inline-block;
    margin-bottom: 6px;
    padding: 3px 10px;
    border-radius: 999px;
    background-color: var(--md-primary-container);
    color: var(--md-on-primary-container);
    font-size: 10px;
    font-weight: 600;
    letter-spacing: 0.06em;
    text-transform: uppercase;
  }

  .sheet-description {
    max-height: 96px;
    overflow-y: auto;
    font-size: 13px;
    line-height: 1.5;
    color: var(--md-on-surface-variant);
    overflow-wrap: anywhere;
  }

  .sheet-aliases {
    display: flex;
    flex-wrap: wrap;
    gap: 6px;
  }

  .alias-chip {
    padding: 3px 8px;
    border-radius: 14px;
    background-color: color-mix(in srgb, var(--md-on-surface) 7%, transparent);
    color: var(--md-on-surface-variant);
    font-size: 10px;
    font-weight: 500;
  }

  .sheet-close {
    display: flex;
    align-items: center;
    justify-content: center;
    flex: 0 0 36px;
    width: 36px;
    height: 36px;
    border: none;
    border-radius: 50%;
    background-color: var(--md-surface-container-highest);
    color: var(--md-on-surface-variant);
    cursor: pointer;
    transition: background-color 0.15s ease, color 0.15s ease;

    &:hover {
      background-color: var(--md-secondary-container);
      color: var(--md-on-secondary-container);
    }

    .mask-icon {
      width: 15px;
      height: 15px;
    }
  }

  .sheet-controls {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 12px;
    padding: 8px 12px 8px 14px;
    border-radius: 22px;
    background-color: color-mix(in srgb, var(--md-surface-container-highest) 65%, transparent);
  }

  .sheet-toggle-label {
    font-size: 13px;
    font-weight: 500;
  }

  .sheet-body {
    flex: 1;
    min-height: 0;
    overflow-y: auto;
    padding: 14px 16px 20px;
  }

  .sheet-settings {
    display: flex;
    flex-direction: column;
  }

  .sheet-loading {
    display: flex;
    align-items: center;
    justify-content: center;
    gap: 10px;
    padding: 40px 12px;
    font-size: 13px;
    color: var(--md-on-surface-variant);
    text-align: center;
  }

  .spinner {
    flex: none;
    width: 18px;
    height: 18px;
    border-radius: 50%;
    border: 2px solid color-mix(in srgb, var(--md-primary) 28%, transparent);
    border-top-color: var(--md-primary);
    animation: spin 0.8s linear infinite;
  }

  .sheet-error {
    margin-bottom: 12px;
    padding: 10px 12px;
    border-radius: 20px;
    background-color: var(--md-error-container);
    color: var(--md-on-error-container);
    font-size: 12px;
    font-weight: 500;
    overflow-wrap: anywhere;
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
