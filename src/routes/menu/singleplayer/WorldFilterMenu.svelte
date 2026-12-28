<script lang="ts">
    import {pop, popOut} from "../../../util/motion";
    import {escapeLayer} from "../../../integration/escape";

    export let title: string;
    export let options: string[];
    export let values: string[];

    let open = false;
    let root: HTMLElement;

    $: summary = values.length === 0
            ? "None"
            : values.length === options.length
                    ? "All"
                    : values.length === 1
                            ? values[0]
                            : `${values.length} selected`;

    const layer = escapeLayer(() => (open = false));
    $: layer.setOpen(open);

    function toggleOption(option: string) {
        values = values.includes(option)
                ? values.filter(value => value !== option)
                : [...values, option];
    }

    function handleWindowClick(event: MouseEvent) {
        if (open && root && !root.contains(event.target as Node)) {
            open = false;
        }
    }
</script>

<svelte:window on:click={handleWindowClick}/>

<div class="filter-select" bind:this={root}>
    <button
            class="filter-trigger"
            class:open
            on:click={() => (open = !open)}
            aria-haspopup="listbox"
            aria-expanded={open}
            aria-label={title}
            type="button"
    >
        <span class="filter-prefix">{title}</span>
        <span class="filter-value">{summary}</span>
        <span class="filter-chevron" aria-hidden="true">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                <path d="m7 10 5 5 5-5"/>
            </svg>
        </span>
    </button>

    {#if open}
        <div
                class="filter-menu"
                role="listbox"
                aria-label={title}
                aria-multiselectable="true"
                in:pop|global={{y: -6, from: 0.97, duration: 260}}
                out:popOut|global={{y: -4, from: 0.98, duration: 120}}
        >
            {#each options as option (option)}
                {@const active = values.includes(option)}
                <button
                        class="filter-option"
                        class:active
                        role="option"
                        aria-selected={active}
                        on:click={() => toggleOption(option)}
                        type="button"
                >
                    <span>{option}</span>
                    {#if active}
                        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                            <path d="m5 12.5 4.5 4.5L19 7.5"/>
                        </svg>
                    {/if}
                </button>
            {/each}
        </div>
    {/if}
</div>

<style lang="scss">
  .filter-select {
    position: relative;
    flex: none;
  }

  .filter-trigger {
    position: relative;
    display: inline-flex;
    align-items: center;
    gap: 6px;
    height: 44px;
    padding: 0 32px 0 15px;
    border-radius: 999px;
    border: 1px solid color-mix(in srgb, var(--md-outline-variant) 72%, transparent);
    background-color: color-mix(in srgb, var(--md-surface-container-high) 62%, transparent);
    color: var(--md-on-surface);
    font-family: inherit;
    white-space: nowrap;
    cursor: pointer;
    transition: border-color 0.2s ease, background-color 0.2s ease;

    &:hover,
    &.open {
      background-color: var(--md-surface-container-high);
    }

    &.open {
      border-color: color-mix(in srgb, var(--md-primary) 72%, transparent);
    }

    &:focus-visible {
      outline: 2px solid var(--md-primary);
      outline-offset: 1px;
    }
  }

  .filter-prefix {
    color: var(--md-on-surface-variant);
    font-size: 12px;
    font-weight: 500;
  }

  .filter-value {
    color: var(--md-on-surface);
    font-size: 13px;
    font-weight: 600;
  }

  .filter-chevron {
    position: absolute;
    right: 11px;
    top: 50%;
    display: flex;
    width: 14px;
    height: 14px;
    color: var(--md-on-surface-variant);
    transform: translateY(-50%);
    transition: transform 0.24s var(--ios-ease-out);
    pointer-events: none;

    svg {
      width: 100%;
      height: 100%;
    }
  }

  .filter-trigger.open .filter-chevron {
    transform: translateY(-50%) rotate(180deg);
  }

  .filter-menu {
    position: absolute;
    right: 0;
    top: calc(100% + 8px);
    z-index: 90;
    display: flex;
    flex-direction: column;
    gap: 2px;
    min-width: 190px;
    padding: 6px;
    border-radius: 20px;
    border: 1px solid color-mix(in srgb, var(--md-outline-variant) 78%, transparent);
    background-color: var(--md-surface-container-high);
    box-shadow:
            0 18px 42px rgba(0, 0, 0, 0.46),
            0 5px 14px rgba(0, 0, 0, 0.28);
    color: var(--md-on-surface);
  }

  .filter-option {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 12px;
    width: 100%;
    padding: 10px 12px;
    border: none;
    border-radius: 14px;
    background: transparent;
    color: var(--md-on-surface-variant);
    font-family: inherit;
    font-size: 13.5px;
    font-weight: 500;
    text-align: left;
    white-space: nowrap;
    cursor: pointer;
    transition: background-color 0.15s ease, color 0.15s ease;

    > svg {
      width: 16px;
      height: 16px;
      flex: none;
    }

    &:hover {
      background-color: var(--md-state-hover);
      color: var(--md-on-surface);
    }

    &:focus-visible {
      outline: 2px solid var(--md-primary);
      outline-offset: -2px;
    }

    &.active {
      background-color: var(--md-secondary-container);
      color: var(--md-on-secondary-container);
      font-weight: 600;
    }
  }

</style>
