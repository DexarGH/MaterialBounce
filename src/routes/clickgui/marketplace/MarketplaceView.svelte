<script lang="ts">
    import {onMount} from "svelte";
    import type {MarketplaceItem} from "../../../integration/types";
    import {
        applyMarketplaceItem,
        getMarketplaceItems,
        installMarketplaceItem,
        removeMarketplaceItem,
        updateMarketplaceItem
    } from "../../../integration/rest";
    import {persistentDataLoaded, setItem} from "../../../integration/persistent_storage";
    import {assetUrl} from "../../../integration/util";

    type MarketType = "Theme" | "Addon" | "Script";
    type SortOption = "popular" | "new";
    type ActionKind = "install" | "remove" | "update" | "apply";

    const TYPE_KEY = "clickgui.marketplace.type";
    const SORT_KEY = "clickgui.marketplace.sort";

    const TYPES: {id: MarketType; label: string}[] = [
        {id: "Theme", label: "Themes"},
        {id: "Addon", label: "Add-ons"},
        {id: "Script", label: "Scripts"}
    ];

    const ACTION_LABELS: Record<ActionKind, string> = {
        install: "Installing",
        remove: "Removing",
        update: "Updating",
        apply: "Applying"
    };

    let type = $state<MarketType>("Theme");
    let sort = $state<SortOption>("popular");
    let page = $state(1);
    let pages = $state(1);
    let totalItems = $state(0);
    let searchInput = $state("");
    let appliedQuery = $state("");
    let items = $state<MarketplaceItem[]>([]);
    let loading = $state(true);
    let loadError = $state<string | null>(null);
    let actionError = $state<string | null>(null);
    let pending = $state<Partial<Record<number, ActionKind>>>({});
    let failedImages = $state<Record<number, boolean>>({});

    let scrollElement = $state<HTMLDivElement>();
    let requestId = 0;
    let searchTimer: ReturnType<typeof setTimeout> | null = null;

    const activeTypeLabel = $derived(TYPES.find(entry => entry.id === type)?.label ?? "Items");
    const countLabel = $derived(`${totalItems} ${totalItems === 1 ? "item" : "items"}`);

    const pageNumbers = $derived.by(() => {
        const total = pages;
        if (total <= 7) {
            return Array.from({length: total}, (_, index) => index + 1);
        }

        const result: number[] = [1];
        const start = Math.max(2, Math.min(page - 1, total - 4));
        const end = Math.min(total - 1, start + 2);

        if (start > 2) {
            result.push(-1);
        }
        for (let value = start; value <= end; value++) {
            result.push(value);
        }
        if (end < total - 1) {
            result.push(-1);
        }
        result.push(total);

        return result;
    });

    function typeLabel(value: string) {
        if (value === "Addon") {
            return "Add-on";
        }
        return value;
    }

    function initial(name: string) {
        const letter = name.trim().match(/[a-z0-9]/i);
        return letter ? letter[0].toUpperCase() : "?";
    }

    function formatCount(value: number) {
        if (!Number.isFinite(value)) {
            return "0";
        }
        if (value >= 1_000_000) {
            return `${(value / 1_000_000).toFixed(1).replace(/\.0$/, "")}M`;
        }
        if (value >= 1_000) {
            return `${(value / 1_000).toFixed(1).replace(/\.0$/, "")}k`;
        }
        return value.toString();
    }

    function formatRating(rating: number) {
        return Number.isFinite(rating) ? rating.toFixed(1) : "0.0";
    }

    function isPending(id: number) {
        return pending[id] !== undefined;
    }

    function pendingLabel(action: ActionKind | undefined) {
        return action ? ACTION_LABELS[action] : "Working";
    }

    function markImageFailed(id: number) {
        failedImages = {...failedImages, [id]: true};
    }

    function scrollToTop() {
        if (scrollElement) {
            scrollElement.scrollTop = 0;
        }
    }

    async function loadItems(silent = false) {
        const currentRequest = ++requestId;

        if (!silent) {
            loading = true;
            loadError = null;
        }

        try {
            const response = await getMarketplaceItems(type, page, appliedQuery, sort);
            if (currentRequest !== requestId) {
                return;
            }

            items = response.items;
            pages = Math.max(1, response.pagination?.pages ?? 1);
            totalItems = response.pagination?.items ?? response.items.length;

            if (response.pagination?.current && response.pagination.current !== page) {
                page = Math.min(Math.max(1, response.pagination.current), pages);
            }
        } catch (error) {
            if (currentRequest !== requestId) {
                return;
            }

            console.error("[Marketplace] Failed to load items", error);
            const message = error instanceof Error ? error.message : "Failed to load the marketplace";

            if (silent) {
                actionError = message;
            } else {
                loadError = message;
            }
        } finally {
            if (currentRequest === requestId) {
                loading = false;
            }
        }
    }

    function setType(next: MarketType) {
        if (type === next) {
            return;
        }

        type = next;
        page = 1;
        actionError = null;
        scrollToTop();
        void setItem(TYPE_KEY, next);
        void loadItems();
    }

    function setSort(next: SortOption) {
        if (sort === next) {
            return;
        }

        sort = next;
        page = 1;
        scrollToTop();
        void setItem(SORT_KEY, next);
        void loadItems();
    }

    function goToPage(target: number) {
        const next = Math.min(Math.max(1, target), pages);
        if (next === page) {
            return;
        }

        page = next;
        actionError = null;
        scrollToTop();
        void loadItems();
    }

    function runSearch(value: string) {
        appliedQuery = value;
        page = 1;
        actionError = null;
        scrollToTop();
        void loadItems();
    }

    function onSearchInput() {
        if (searchTimer !== null) {
            clearTimeout(searchTimer);
        }

        const next = searchInput.trim();
        if (next === appliedQuery) {
            return;
        }

        searchTimer = setTimeout(() => {
            searchTimer = null;
            runSearch(next);
        }, 320);
    }

    function clearSearch() {
        if (searchTimer !== null) {
            clearTimeout(searchTimer);
            searchTimer = null;
        }

        searchInput = "";
        if (appliedQuery !== "") {
            runSearch("");
        }
    }

    async function runAction(item: MarketplaceItem, action: ActionKind) {
        if (pending[item.id]) {
            return;
        }

        pending = {...pending, [item.id]: action};
        actionError = null;

        try {
            if (action === "install") {
                await installMarketplaceItem(item.id);
            } else if (action === "remove") {
                await removeMarketplaceItem(item.id);
            } else if (action === "update") {
                await updateMarketplaceItem(item.id);
            } else {
                await applyMarketplaceItem(item.id);
            }

            await loadItems(true);
        } catch (error) {
            console.error(`[Marketplace] Failed to ${action} item ${item.id}`, error);
            actionError = error instanceof Error ? error.message : `Failed to ${action} ${item.name}`;
        } finally {
            const next = {...pending};
            delete next[item.id];
            pending = next;
        }
    }

    onMount(() => {
        void (async () => {
            try {
                await persistentDataLoaded;

                const storedType = localStorage.getItem(TYPE_KEY) as MarketType | null;
                if (storedType && TYPES.some(entry => entry.id === storedType)) {
                    type = storedType;
                }

                const storedSort = localStorage.getItem(SORT_KEY) as SortOption | null;
                if (storedSort === "popular" || storedSort === "new") {
                    sort = storedSort;
                }
            } catch {
                // Persistent storage is optional.
            }

            await loadItems();
        })();

        return () => {
            if (searchTimer !== null) {
                clearTimeout(searchTimer);
            }
        };
    });
</script>

<div class="clickgui-page marketplace-page">
    <header class="page-head">
        <div class="head-titles">
            <h1>Marketplace</h1>
            <span class="head-sub">Themes, add-ons and scripts shared by the community</span>
        </div>

        <label class="search-box">
            <span class="search-icon" aria-hidden="true"></span>
            <input
                    type="search"
                    placeholder="Search the marketplace..."
                    aria-label="Search the marketplace"
                    autocomplete="off"
                    spellcheck="false"
                    bind:value={searchInput}
                    oninput={onSearchInput}
            >
            {#if searchInput}
                <button
                        class="search-clear"
                        aria-label="Clear search"
                        onclick={clearSearch}
                        type="button"
                >
                    <span class="mask-icon" style={`--icon: url('${assetUrl("img/menu/icon-close.svg")}')`}></span>
                </button>
            {/if}
        </label>
    </header>

    <div class="toolbar">
        <div class="segmented" role="group" aria-label="Marketplace type">
            {#each TYPES as entry (entry.id)}
                <button
                        class="segment"
                        class:active={type === entry.id}
                        aria-pressed={type === entry.id}
                        onclick={() => setType(entry.id)}
                        type="button"
                >
                    {entry.label}
                </button>
            {/each}
        </div>

        <div class="toolbar-right">
            {#if !loading}
                <span class="result-count">{countLabel}</span>
            {/if}
            <div class="sort-group" role="group" aria-label="Sort marketplace">
                <button
                        class="sort-btn"
                        class:active={sort === "popular"}
                        aria-pressed={sort === "popular"}
                        onclick={() => setSort("popular")}
                        type="button"
                >
                    Popular
                </button>
                <button
                        class="sort-btn"
                        class:active={sort === "new"}
                        aria-pressed={sort === "new"}
                        onclick={() => setSort("new")}
                        type="button"
                >
                    Newest
                </button>
            </div>
        </div>
    </div>

    {#if actionError}
        <div class="banner" role="alert">
            <span class="banner-icon" aria-hidden="true">!</span>
            <span class="banner-text">{actionError}</span>
            <button
                    class="banner-close"
                    aria-label="Dismiss error"
                    onclick={() => (actionError = null)}
                    type="button"
            >
                <span class="mask-icon" style={`--icon: url('${assetUrl("img/menu/icon-close.svg")}')`}></span>
            </button>
        </div>
    {/if}

    <div class="market-scroll" bind:this={scrollElement}>
        {#if loading && items.length === 0}
            <div class="market-grid" aria-hidden="true">
                {#each Array(6) as _, index (index)}
                    <div class="item-card skeleton">
                        <div class="sk-thumb"></div>
                        <div class="item-body">
                            <span class="sk-line" style="width: 62%"></span>
                            <span class="sk-line" style="width: 36%"></span>
                            <span class="sk-line" style="width: 92%"></span>
                            <span class="sk-line" style="width: 74%"></span>
                            <div class="sk-footer">
                                <span class="sk-pill"></span>
                                <span class="sk-pill"></span>
                                <span class="sk-button"></span>
                            </div>
                        </div>
                    </div>
                {/each}
            </div>
        {:else if loadError}
            <div class="empty-state">
                <div class="empty-icon">
                    <span class="mask-icon" style={`--icon: url('${assetUrl("img/menu/icon-close.svg")}')`}></span>
                </div>
                <div class="empty-title">Could not load the marketplace</div>
                <div class="empty-text">{loadError}</div>
                <button class="tonal-button" onclick={() => loadItems()} type="button">Try again</button>
            </div>
        {:else if items.length === 0}
            <div class="empty-state">
                <div class="empty-icon">
                    <span class="mask-icon" style={`--icon: url('${assetUrl("img/menu/icon-search.svg")}')`}></span>
                </div>
                <div class="empty-title">
                    {appliedQuery ? `No results for "${appliedQuery}"` : "Nothing here yet"}
                </div>
                <div class="empty-text">
                    {appliedQuery
                        ? "Try a different name or check the other types."
                        : `No ${activeTypeLabel.toLowerCase()} are available right now.`}
                </div>
                {#if appliedQuery}
                    <button class="tonal-button" onclick={clearSearch} type="button">Clear search</button>
                {:else}
                    <button class="tonal-button" onclick={() => loadItems()} type="button">Refresh</button>
                {/if}
            </div>
        {:else}
            <div class="market-grid" class:refreshing={loading} aria-busy={loading}>
                {#each items as item (item.id)}
                    <article class="item-card" class:busy={isPending(item.id)}>
                        <div class="thumb">
                            {#if item.image && !failedImages[item.id]}
                                <img
                                        src={item.image}
                                        alt=""
                                        loading="lazy"
                                        onerror={() => markImageFailed(item.id)}
                                >
                            {:else}
                                <span class="thumb-fallback" aria-hidden="true">{initial(item.name)}</span>
                            {/if}

                            <div class="thumb-badges">
                                <span class="badge">{typeLabel(item.type)}</span>
                                {#if item.featured}
                                    <span class="badge featured">Featured</span>
                                {/if}
                            </div>

                            {#if item.inUse}
                                <span class="badge in-use">In use</span>
                            {/if}
                        </div>

                        <div class="item-body">
                            <div class="item-title-row">
                                <h2 class="item-name" title={item.name}>{item.name}</h2>
                                {#if item.rating !== null && item.rating !== undefined}
                                    <span class="item-rating" title="{formatRating(item.rating)} out of 5">
                                        <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
                                            <path d="M12 17.27L18.18 21l-1.64-7.03L22 9.24l-7.19-.61L12 2 9.19 8.63 2 9.24l5.46 4.73L5.82 21z"/>
                                        </svg>
                                        {formatRating(item.rating)}
                                    </span>
                                {/if}
                            </div>

                            {#if item.author}
                                <div class="item-author">by {item.author}</div>
                            {/if}

                            <p class="item-summary">{item.summary || "No description provided."}</p>

                            <div class="item-meta">
                                <span class="meta-pill" title="{item.downloads} downloads">
                                    <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
                                        <path d="M19 9h-4V3H9v6H5l7 7 7-7zM5 18v2h14v-2H5z"/>
                                    </svg>
                                    {formatCount(item.downloads)}
                                </span>
                                <span class="meta-pill" title="{item.reviews} reviews">
                                    <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
                                        <path d="M21.99 4c0-1.1-.89-2-1.99-2H4c-1.1 0-2 .9-2 2v12c0 1.1.9 2 2 2h14l4 4-.01-18z"/>
                                    </svg>
                                    {formatCount(item.reviews)}
                                </span>
                                {#if item.installed}
                                    <span class="meta-pill installed" title="Installed version">
                                        v{item.installed.version}
                                    </span>
                                {/if}
                            </div>

                            <div class="item-footer">
                                <div class="item-status">
                                    {#if item.restartRequired}
                                        <span class="status-note warn">Restart required</span>
                                    {:else if item.inUse}
                                        <span class="status-note accent">Currently in use</span>
                                    {:else if !item.subscribed && !item.installable}
                                        <span class="status-note">
                                            {item.notFor ? `Not for ${item.notFor}` : "No compatible release"}
                                        </span>
                                    {:else if item.update}
                                        <span class="status-note accent">Update available</span>
                                    {:else if item.subscribed}
                                        <span class="status-note">Installed</span>
                                    {/if}
                                </div>

                                <div class="item-actions">
                                    {#if isPending(item.id)}
                                        <span class="action-busy">
                                            <span class="spinner" aria-hidden="true"></span>
                                            {pendingLabel(pending[item.id])}
                                        </span>
                                    {:else if item.subscribed}
                                        {#if item.update}
                                            <button
                                                    class="btn tonal"
                                                    onclick={() => runAction(item, "update")}
                                                    type="button"
                                            >
                                                Update
                                            </button>
                                        {/if}
                                        {#if item.type === "Theme" && item.installed && !item.inUse && !item.restartRequired}
                                            <button
                                                    class="btn filled"
                                                    onclick={() => runAction(item, "apply")}
                                                    type="button"
                                            >
                                                Apply
                                            </button>
                                        {/if}
                                        <button
                                                class="btn text"
                                                onclick={() => runAction(item, "remove")}
                                                type="button"
                                        >
                                            Remove
                                        </button>
                                    {:else if item.installable}
                                        <button
                                                class="btn filled"
                                                onclick={() => runAction(item, "install")}
                                                type="button"
                                        >
                                            Install
                                        </button>
                                    {:else}
                                        <button class="btn filled" disabled type="button">Install</button>
                                    {/if}
                                </div>
                            </div>
                        </div>
                    </article>
                {/each}
            </div>
        {/if}
    </div>

    {#if !loading && !loadError && pages > 1}
        <footer class="pager" aria-label="Marketplace pages">
            <button
                    class="pager-btn arrow"
                    disabled={page <= 1}
                    onclick={() => goToPage(page - 1)}
                    type="button"
            >
                Previous
            </button>
            {#each pageNumbers as pageNumber, index (`${pageNumber}-${index}`)}
                {#if pageNumber === -1}
                    <span class="pager-gap" aria-hidden="true">&hellip;</span>
                {:else}
                    <button
                            class="pager-btn page-num"
                            class:active={pageNumber === page}
                            aria-current={pageNumber === page ? "page" : undefined}
                            aria-label="Page {pageNumber}"
                            onclick={() => goToPage(pageNumber)}
                            type="button"
                    >
                        {pageNumber}
                    </button>
                {/if}
            {/each}
            <button
                    class="pager-btn arrow"
                    disabled={page >= pages}
                    onclick={() => goToPage(page + 1)}
                    type="button"
            >
                Next
            </button>
        </footer>
    {/if}
</div>

<style lang="scss">
  .marketplace-page {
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
    gap: 16px;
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

  .search-box {
    display: flex;
    align-items: center;
    gap: 8px;
    flex: 0 1 340px;
    min-width: 220px;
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
    transition: background-color 0.15s ease, color 0.15s ease;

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

  .toolbar {
    display: flex;
    align-items: center;
    justify-content: space-between;
    flex-wrap: wrap;
    gap: 10px 16px;
    flex: none;
    padding: 0 4px;
  }

  .segmented {
    display: flex;
    align-items: center;
    gap: 2px;
    padding: 4px;
    border-radius: 999px;
    background-color: color-mix(in srgb, var(--md-surface-container-high) 86%, transparent);
    border: 1px solid color-mix(in srgb, var(--md-outline-variant) 80%, transparent);
  }

  .segment {
    padding: 8px 18px;
    border: none;
    border-radius: 999px;
    background: transparent;
    color: var(--md-on-surface-variant);
    font-family: inherit;
    font-size: 13px;
    font-weight: 500;
    cursor: pointer;
    transition: background-color 0.18s ease, color 0.18s ease;

    &:hover {
      color: var(--md-on-surface);
      background-color: var(--md-state-hover);
    }

    &.active {
      background-color: var(--md-secondary-container);
      color: var(--md-on-secondary-container);

      &:hover {
        background-color: var(--md-secondary-container);
      }
    }
  }

  .toolbar-right {
    display: flex;
    align-items: center;
    gap: 12px;
    min-width: 0;
  }

  .result-count {
    font-size: 12px;
    color: var(--md-on-surface-variant);
    white-space: nowrap;
  }

  .sort-group {
    display: flex;
    align-items: center;
    gap: 2px;
    padding: 3px;
    border-radius: 999px;
    border: 1px solid color-mix(in srgb, var(--md-outline-variant) 80%, transparent);
    background-color: color-mix(in srgb, var(--md-surface-container) 70%, transparent);
  }

  .sort-btn {
    padding: 6px 14px;
    border: none;
    border-radius: 999px;
    background: transparent;
    color: var(--md-on-surface-variant);
    font-family: inherit;
    font-size: 12px;
    font-weight: 500;
    cursor: pointer;
    transition: background-color 0.18s ease, color 0.18s ease;

    &:hover {
      color: var(--md-on-surface);
      background-color: var(--md-state-hover);
    }

    &.active {
      background-color: color-mix(in srgb, var(--accent-color) 16%, transparent);
      color: var(--md-primary);
    }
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

    .mask-icon {
      width: 13px;
      height: 13px;
    }
  }

  .market-scroll {
    flex: 1;
    min-height: 0;
    overflow-y: auto;
    padding: 2px 6px 8px 2px;
  }

  .market-grid {
    display: grid;
    grid-template-columns: repeat(auto-fill, minmax(264px, 1fr));
    gap: 14px;
    align-content: start;
    transition: opacity 0.15s ease, filter 0.15s ease;

    &.refreshing {
      opacity: 0.55;
      filter: saturate(0.75);
      pointer-events: none;
    }
  }

  .item-card {
    position: relative;
    display: flex;
    flex-direction: column;
    min-width: 0;
    overflow: hidden;
    border-radius: 30px;
    background-color: color-mix(in srgb, var(--md-surface-container) 92%, transparent);
    border: 1px solid color-mix(in srgb, var(--md-on-surface) 6%, transparent);
    transition:
            background-color 0.25s ease,
            border-color 0.25s ease,
            transform 0.376s var(--ios-bouncy),
            box-shadow 0.3s ease;

    &:hover {
      background-color: color-mix(in srgb, var(--md-surface-container-high) 94%, transparent);
      border-color: color-mix(in srgb, var(--md-on-surface) 10%, transparent);
      transform: translateY(-4px);
      box-shadow: var(--md-elevation-2);

      .thumb img {
        transform: scale(1.045);
      }
    }

    &.busy {
      border-color: color-mix(in srgb, var(--accent-color) 38%, transparent);
    }
  }

  .thumb {
    position: relative;
    flex: none;
    aspect-ratio: 16 / 9;
    overflow: hidden;
    background:
      radial-gradient(120% 140% at 12% 8%, color-mix(in srgb, var(--accent-color) 34%, transparent) 0%, transparent 55%),
      radial-gradient(110% 130% at 88% 95%, color-mix(in srgb, #ffb0cd 22%, transparent) 0%, transparent 58%),
      linear-gradient(140deg, var(--md-surface-container-high), var(--md-surface-container));

    img {
      display: block;
      width: 100%;
      height: 100%;
      object-fit: cover;
      transition: transform 0.55s var(--ios-ease-out);
    }

    &::after {
      position: absolute;
      inset: 0;
      content: "";
      pointer-events: none;
      background: linear-gradient(
        to bottom,
        rgba(8, 6, 14, 0.45) 0%,
        rgba(8, 6, 14, 0) 36%,
        rgba(8, 6, 14, 0) 100%
      );
    }
  }

  .thumb-fallback {
    position: absolute;
    inset: 0;
    display: flex;
    align-items: center;
    justify-content: center;
    font-size: 52px;
    font-weight: 600;
    letter-spacing: -0.02em;
    color: color-mix(in srgb, var(--md-on-surface) 72%, var(--accent-color));
    text-shadow: 0 8px 30px rgba(0, 0, 0, 0.35);
  }

  .thumb-badges {
    position: absolute;
    top: 10px;
    left: 10px;
    z-index: 1;
    display: flex;
    flex-wrap: wrap;
    gap: 6px;
  }

  .badge {
    padding: 3px 9px;
    border-radius: 999px;
    background-color: rgba(12, 9, 18, 0.55);
    color: #f4effa;
    font-size: 10px;
    font-weight: 600;
    letter-spacing: 0.02em;
    line-height: 1.4;

    &.featured {
      background-color: var(--md-primary);
      color: var(--md-on-primary);
    }

    &.in-use {
      position: absolute;
      right: 10px;
      bottom: 10px;
      z-index: 1;
      background-color: var(--md-primary-container);
      color: var(--md-on-primary-container);
    }
  }

  .item-body {
    display: flex;
    flex-direction: column;
    flex: 1;
    gap: 7px;
    min-width: 0;
    padding: 14px 16px 14px;
  }

  .item-title-row {
    display: flex;
    align-items: flex-start;
    justify-content: space-between;
    gap: 8px;
  }

  .item-name {
    min-width: 0;
    font-size: 15px;
    font-weight: 600;
    letter-spacing: -0.01em;
    line-height: 1.3;
    color: var(--md-on-surface);
    overflow-wrap: anywhere;
    display: -webkit-box;
    line-clamp: 2;
    -webkit-line-clamp: 2;
    -webkit-box-orient: vertical;
    overflow: hidden;
  }

  .item-rating {
    display: inline-flex;
    align-items: center;
    gap: 3px;
    flex: none;
    padding: 2px 7px;
    border-radius: 999px;
    background-color: color-mix(in srgb, var(--warning-color) 14%, transparent);
    color: var(--warning-color);
    font-size: 11px;
    font-weight: 600;
    font-variant-numeric: tabular-nums;

    svg {
      display: block;
      width: 11px;
      height: 11px;
    }
  }

  .item-author {
    font-size: 11.5px;
    color: var(--md-on-surface-variant);
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  .item-summary {
    font-size: 12.5px;
    line-height: 1.5;
    color: var(--md-on-surface-variant);
    overflow-wrap: anywhere;
    display: -webkit-box;
    line-clamp: 3;
    -webkit-line-clamp: 3;
    -webkit-box-orient: vertical;
    overflow: hidden;
  }

  .item-meta {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 6px;
    margin-top: auto;
    padding-top: 4px;
  }

  .meta-pill {
    display: inline-flex;
    align-items: center;
    gap: 4px;
    padding: 3px 8px;
    border-radius: 14px;
    background-color: color-mix(in srgb, var(--md-on-surface) 6%, transparent);
    color: var(--md-on-surface-variant);
    font-size: 10.5px;
    font-weight: 500;
    font-variant-numeric: tabular-nums;
    white-space: nowrap;

    svg {
      display: block;
      width: 11px;
      height: 11px;
      opacity: 0.85;
    }

    &.installed {
      background-color: var(--md-secondary-container);
      color: var(--md-on-secondary-container);
    }
  }

  .item-footer {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 8px;
    min-height: 38px;
    margin-top: 2px;
    padding-top: 10px;
    border-top: 1px solid color-mix(in srgb, var(--md-outline-variant) 45%, transparent);
  }

  .item-status {
    flex: 1;
    min-width: 0;
  }

  .status-note {
    display: block;
    font-size: 11px;
    font-weight: 500;
    line-height: 1.3;
    color: var(--md-on-surface-variant);
    overflow-wrap: anywhere;

    &.accent {
      color: var(--md-primary);
    }

    &.warn {
      color: var(--warning-color);
    }
  }

  .item-actions {
    display: flex;
    align-items: center;
    justify-content: flex-end;
    flex-wrap: wrap;
    flex: none;
    gap: 6px;
  }

  .btn {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    height: 32px;
    padding: 0 14px;
    border: none;
    border-radius: 999px;
    font-family: inherit;
    font-size: 12px;
    font-weight: 600;
    letter-spacing: 0.01em;
    white-space: nowrap;
    cursor: pointer;
    transition: background-color 0.2s ease, color 0.2s ease, box-shadow 0.2s ease, transform 0.376s var(--ios-bouncy);

    &:active:not(:disabled) {
      transform: scale(0.94);
      transition-duration: 0.12s;
    }

    &:disabled {
      opacity: 0.45;
      cursor: default;
      pointer-events: none;
    }

    &.filled {
      background-color: var(--md-primary);
      color: var(--md-on-primary);

      &:hover {
        background-color: var(--accent-hover-color);
      }
    }

    &.tonal {
      background-color: var(--md-secondary-container);
      color: var(--md-on-secondary-container);

      &:hover {
        background-color: color-mix(in srgb, var(--md-secondary-container) 86%, var(--md-on-surface));
      }
    }

    &.text {
      padding: 0 10px;
      background-color: transparent;
      color: var(--md-on-surface-variant);

      &:hover {
        background-color: var(--md-state-hover);
        color: var(--md-on-surface);
      }
    }
  }

  .action-busy {
    display: inline-flex;
    align-items: center;
    gap: 6px;
    height: 32px;
    padding: 0 6px;
    font-size: 11.5px;
    font-weight: 500;
    color: var(--md-on-surface-variant);
    white-space: nowrap;
  }

  .spinner {
    flex: none;
    width: 15px;
    height: 15px;
    border-radius: 50%;
    border: 2px solid color-mix(in srgb, var(--md-primary) 28%, transparent);
    border-top-color: var(--md-primary);
    animation: spin 0.8s linear infinite;
  }

  .item-card.skeleton {
    &:hover {
      background-color: color-mix(in srgb, var(--md-surface-container) 92%, transparent);
      border-color: color-mix(in srgb, var(--md-on-surface) 6%, transparent);
    }

    .item-body {
      gap: 10px;
    }

    .sk-footer {
      display: flex;
      align-items: center;
      gap: 8px;
      margin-top: auto;
      padding-top: 12px;
    }
  }

  .sk-thumb {
    aspect-ratio: 16 / 9;
    background-color: var(--md-surface-container-high);
    animation: pulse 1.4s ease-in-out infinite;
  }

  .sk-line {
    display: block;
    height: 10px;
    border-radius: 999px;
    background-color: var(--md-surface-container-highest);
    animation: pulse 1.4s ease-in-out infinite;
  }

  .sk-pill {
    display: block;
    width: 46px;
    height: 18px;
    border-radius: 14px;
    background-color: var(--md-surface-container-highest);
    animation: pulse 1.4s ease-in-out infinite;
  }

  .sk-button {
    display: block;
    width: 64px;
    height: 30px;
    margin-left: auto;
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
    overflow-wrap: anywhere;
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
    transition: background-color 0.15s ease;

    &:hover {
      background-color: var(--accent-hover-color);
    }
  }

  .pager {
    display: flex;
    align-items: center;
    justify-content: center;
    flex-wrap: wrap;
    gap: 6px;
    flex: none;
    padding-top: 2px;
  }

  .pager-btn {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    min-width: 34px;
    height: 34px;
    padding: 0 12px;
    border: none;
    border-radius: 999px;
    background-color: transparent;
    color: var(--md-on-surface-variant);
    font-family: inherit;
    font-size: 12px;
    font-weight: 600;
    cursor: pointer;
    transition: background-color 0.15s ease, color 0.15s ease;

    &:hover:not(:disabled) {
      background-color: var(--md-state-hover);
      color: var(--md-on-surface);
    }

    &:disabled {
      opacity: 0.35;
      cursor: default;
    }

    &.active {
      background-color: var(--md-secondary-container);
      color: var(--md-on-secondary-container);
    }

    &.arrow {
      padding: 0 16px;
      background-color: color-mix(in srgb, var(--md-surface-container-high) 85%, transparent);
      color: var(--md-on-surface);

      &:hover:not(:disabled) {
        background-color: var(--md-surface-container-highest);
      }
    }
  }

  .pager-gap {
    width: 18px;
    text-align: center;
    color: var(--md-on-surface-variant);
    font-size: 12px;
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
