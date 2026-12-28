<script lang="ts">
    import {pop, popOut} from "../../../../../util/motion";
    import {escapeLayer} from "../../../../../integration/escape";

    export let closeOnInternalClick: boolean;

    let expanded = false;
    let selectElement: HTMLElement;
    let headerElement: HTMLElement;

    function handleWindowClick(e: MouseEvent) {
        if (!selectElement.contains(e.target as Node)) {
            expanded = false;
        }
    }

    function handleSelectClick(e:MouseEvent) {
        if (closeOnInternalClick) {
            expanded = !expanded;
        } else {
            if (!expanded) {
                expanded = true;
            } else {
                expanded = !headerElement.contains(e.target as Node);
            }
        }
    }

    const layer = escapeLayer(() => expanded = false);
    $: layer.setOpen(expanded);
</script>

<svelte:window on:click={handleWindowClick}/>

<!-- svelte-ignore a11y-click-events-have-key-events -->
<!-- svelte-ignore a11y-no-static-element-interactions -->
<div class="select" class:expanded bind:this={selectElement} on:click={handleSelectClick}>
    <div class="header" bind:this={headerElement}>
        <span class="title">
            <slot name="title"/>
        </span>
        <img src="img/menu/icon-select-arrow.svg" alt="expand">
    </div>
    {#if expanded}
        <div class="options" in:pop|global={{y: -4, from: 0.98, duration: 340}} out:popOut|global={{y: -2, from: 0.99, duration: 130}}>
            <slot name="options"></slot>
        </div>
    {/if}
</div>

<style lang="scss">

  .select {
    cursor: pointer;
    min-width: 250px;
    position: relative;

    &.expanded {
      .header {
        border-radius: 22px 22px 0 0;
        background-color: var(--md-surface-container-high);
      }
    }

    &:hover .header {
      background-color: var(--md-surface-container-highest);
    }
  }

  .header {
    background-color: var(--md-surface-container-high);
    border: 1px solid var(--md-outline-variant);
    padding: 14px 18px;
    display: flex;
    column-gap: 16px;
    align-items: center;
    justify-content: space-between;
    border-radius: 22px;
    transition: border-radius .2s ease, background-color .18s ease, border-color .18s ease;

    .title {
      color: var(--md-on-surface);
      font-size: 16px;
      font-weight: 500;
    }

    img {
      width: 16px;
      height: 16px;
      opacity: .8;
    }
  }

  .options {
    position: absolute;
    z-index: 1000;
    width: 100%;
    box-sizing: border-box;
    border-radius: 0 0 22px 22px;
    max-height: 250px;
    overflow: auto;
    background-color: var(--md-surface-container);
    border: 1px solid var(--md-outline-variant);
    border-top: none;
    box-shadow: 0 8px 24px rgba(0, 0, 0, .35);
    padding: 4px 0;
  }
</style>
