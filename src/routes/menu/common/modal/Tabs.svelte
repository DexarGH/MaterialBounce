<script lang="ts">
    import type {Component, Snippet} from "svelte";

    interface Props {
        tabs: Tab[];
        activeTab?: number;
        onChangeTab?: (activeTab: number) => void | Promise<void>;
    }

    type Content = Component | Snippet;

    type SubTab = {
        title: string;
        content: Content;
    };

    type Tab = {
        title: string;
        icon: string;
        content: Content | SubTab[];
    };

    let availableTabsElement = $state<HTMLElement | undefined>();
    let activeSubTabs = $state<Record<number, number>>({});

    let {tabs, activeTab = $bindable(0), onChangeTab}: Props = $props();

    let subTabs = $derived(tabs[activeTab]?.content ?? []) as SubTab[];

    const ActiveContent = $derived.by(() => {
        const content = tabs[activeTab]?.content;

        if (Array.isArray(content)) {
            if (content.length === 0) {
                return undefined;
            }

            const activeSubTab = activeSubTabs[activeTab] ?? 0;
            return content[Math.min(activeSubTab, content.length - 1)]?.content;
        }

        return content;
    });

    function setActiveTab(i: number) {
        activeTab = i;
        onChangeTab?.(activeTab);
    }

    function setActiveSubTab(i: number) {
        activeSubTabs[activeTab] = i;
    }
</script>

<div class="tabs">
    <div class="available-tabs" bind:this={availableTabsElement}>
        {#each tabs as {title, icon}, index}
            <button
                    class="tab-button"
                    class:active={index === activeTab}
                    onclick={() => setActiveTab(index)}
                    type="button"
            >
                <img class="icon" src="img/menu/altmanager/{icon}" alt={title}>
                <span>{title}</span>
            </button>
        {/each}
    </div>

    <div style="width: {availableTabsElement?.clientWidth}px">
        {#if Array.isArray(tabs[activeTab]?.content)}
            <div class="available-sub-tabs">
                {#each subTabs as subTab, index (subTab.title)}
                    <button
                            class="sub-tab-button"
                            class:active={index === (activeSubTabs[activeTab] ?? 0)}
                            onclick={() => setActiveSubTab(index)}
                            type="button"
                    >
                        {subTab.title}
                    </button>
                {/each}
            </div>
        {/if}

        <div class="content">
            {#if ActiveContent}
                <ActiveContent/>
            {/if}
        </div>
    </div>
</div>

<style lang="scss">

  .available-tabs {
    display: flex;
    column-gap: 12px;
  }

  .tab-button {
    font-family: inherit;
    background-color: transparent;
    color: var(--md-on-surface-variant);
    padding: 12px 16px;
    border: 1px solid transparent;
    border-radius: 26px;
    flex-grow: 1;
    display: flex;
    flex-direction: column;
    align-items: center;
    row-gap: 8px;
    cursor: pointer;
    transition: background-color .18s ease, color .18s ease, border-color .18s ease;
    font-weight: 600;
    font-size: 14px;

    &:hover {
      background-color: color-mix(in srgb, var(--md-on-surface) 8%, transparent);
      color: var(--md-on-surface);
    }

    .icon {
      height: 26px;
    }

    &.active {
      background-color: var(--md-secondary-container);
      color: var(--md-on-secondary-container);
      border-color: transparent;
    }
  }

  .available-sub-tabs {
    background-color: var(--md-surface-container-high);
    border: 1px solid var(--md-outline-variant);
    border-radius: 22px;
    overflow: hidden;
    margin-top: 16px;
    padding: 4px;
    display: flex;
    gap: 4px;
  }

  .sub-tab-button {
    all: unset;
    flex: 1;
    color: var(--md-on-surface-variant);
    font-family: inherit;
    text-align: center;
    padding: 8px 12px;
    border-radius: 18px;
    cursor: pointer;
    font-weight: 600;
    font-size: 13px;
    transition: background-color .18s ease, color .18s ease;

    &:hover {
      color: var(--md-on-surface);
    }

    &.active {
      background-color: var(--md-surface-container-highest);
      color: var(--md-primary);
    }
  }

  .content {
    margin-top: 32px;
  }
</style>
