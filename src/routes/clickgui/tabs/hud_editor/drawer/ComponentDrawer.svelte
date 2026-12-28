<script lang="ts">
    import type {HudComponentCatalogEntry, Metadata} from "../../../../../integration/types";
    import {onMount, tick} from "svelte";
    import {addComponent, getComponentCatalog, getMetadata} from "../../../../../integration/rest";
    import DrawerHudComponent from "./DrawerHudComponent.svelte";
    import {slide, slideOut} from "../../../../../util/motion";
    import {escapeLayer} from "../../../../../integration/escape";

    let metadata: Metadata;

    let drawerShown = $state(false);
    let components: HudComponentCatalogEntry[] = $state([]);
    let filteredComponents: HudComponentCatalogEntry[] = $state([]);
    let drawerElement: HTMLElement | null = $state(null);
    let searchInput: HTMLInputElement | null = $state(null);
    let query = $state("");

    onMount(async () => {
        metadata = await getMetadata();
        await refreshComponents();
    });

    async function refreshComponents() {
        components = (await getComponentCatalog(metadata.id)).sort((a, b) => a.name.localeCompare(b.name));
        filteredComponents = components.filter(c => c.name.toLowerCase().includes(query.toLowerCase()));
    }

    function handleWindowClick(e: MouseEvent) {
        if (!e.target || !drawerElement) return;

        if (!drawerElement.contains(e.target as HTMLBRElement)) {
            drawerShown = false;
        }
    }

    function handleSearch() {
        filteredComponents = components.filter(c => c.name.toLowerCase().includes(query.toLowerCase()));
    }

    async function toggleDrawer() {
        drawerShown = !drawerShown;
        query = "";

        if (drawerShown) {
            await refreshComponents();
            await tick();
            searchInput?.focus();
        }
    }

    async function handleAddComponent(component: HudComponentCatalogEntry) {
        await addComponent(component.id);
        if (component.singleton) {
            component.canAdd = false;
        }
        drawerShown = false;
        query = "";
    }

    const layer = escapeLayer(() => {
        drawerShown = false;
        query = "";
    });
    $effect(() => layer.setOpen(drawerShown));
</script>

<svelte:window onclick={handleWindowClick}/>

<div class="component-drawer" bind:this={drawerElement}>
    <button class="button-toggle-drawer" onclick={toggleDrawer} in:slide={{y: -10, duration: 320}} out:slideOut={{y: -8, duration: 160}}>Add Component</button>

    {#if drawerShown}
        <div class="drawer" in:slide={{y: -12, duration: 380}} out:slideOut={{y: -8, duration: 160}}>
            <input bind:this={searchInput} type="text" class="input-search" placeholder="Search" bind:value={query}
                   oninput={handleSearch}>

            <div class="component-list">
                {#if filteredComponents.length !== 0}
                    {#each filteredComponents as c}
                        <DrawerHudComponent component={c} onselect={handleAddComponent}/>
                    {/each}
                {:else}
                    <span class="no-results">No components found</span>
                {/if}
            </div>
        </div>
    {/if}
</div>

<style lang="scss">

  .component-drawer {
    position: fixed;
    left: 50%;
    transform: translateX(-50%);
    top: 70px;
    z-index: 9999;
  }

  .input-search {
    all: unset;
    font-family: inherit;
    color: var(--md-on-surface);
    font-size: 15px;
    background-color: var(--md-surface-container-high);
    border: 1px solid var(--md-outline-variant);
    border-radius: 26px;
    padding: 12px 18px;
    width: 100%;
    box-sizing: border-box;

    &::placeholder {
      color: var(--md-on-surface-variant);
    }
  }

  .drawer {
    border-radius: 26px;
    width: 600px;
    position: absolute;
    left: 50%;
    transform: translateX(-50%);
    box-shadow: var(--md-elevation-2);
    background-color: var(--md-surface-container);
    border: 1px solid var(--md-outline-variant);
    overflow: hidden;
    margin-top: 16px;
  }

  .component-list {
    display: flex;
    flex-direction: column;
    row-gap: 8px;
    max-height: 400px;
    overflow: auto;
    padding: 12px;
  }

  .button-toggle-drawer {
    padding: 10px 16px;
    background-color: var(--md-secondary-container);
    color: var(--md-on-secondary-container);
    border: none;
    font-family: inherit;
    font-size: 14px;
    cursor: pointer;
    font-weight: 600;
    border-radius: 22px;
    transition: background-color .18s ease;

    &:hover {
      background-color: color-mix(in srgb, var(--md-on-secondary-container) 10%, var(--md-secondary-container));
    }
  }

  .no-results {
    color: var(--md-on-surface-variant);
    padding: 0 10px;
    font-size: 13px;
  }
</style>
