<script lang="ts">
    import {createEventDispatcher} from "svelte";
    import CircleLoader from "../CircleLoader.svelte";

    export let title: string;
    export let disabled = false;
    export let secondary = false;
    export let inset = false;
    export let listenForEnter = false;
    export let loading = false;

    const dispatch = createEventDispatcher();

    function handleKeyDown(e: KeyboardEvent) {
        if (!listenForEnter) {
            return;
        }
        if (e.key === "Enter") {
            dispatch("click");
        }
    }
</script>

<svelte:window on:keydown={handleKeyDown}/>
<button class="button-setting" class:inset type="button" on:click={() => dispatch("click")} {disabled} class:secondary>
    {#if loading}
        <CircleLoader/>
    {/if}
    {title}
</button>

<style lang="scss">

  .button-setting {
    position: relative;
    border: none;
    background-color: var(--md-primary);
    color: var(--md-on-primary);
    font-family: inherit;
    padding: 14px 24px;
    border-radius: 26px;
    font-size: 16px;
    font-weight: 600;
    letter-spacing: .01em;
    transition: background-color .18s ease, box-shadow .18s ease, opacity .18s ease;

    &.inset {
      margin: 0 24px;
    }

    &.secondary {
      background-color: var(--md-secondary-container);
      color: var(--md-on-secondary-container);
    }

    &:not([disabled]):hover {
      background-color: color-mix(in srgb, var(--md-on-primary) 12%, var(--md-primary));
      box-shadow: var(--md-elevation-1);
      cursor: pointer;

      &.secondary {
        background-color: color-mix(in srgb, var(--md-on-secondary-container) 10%, var(--md-secondary-container));
      }
    }

    &[disabled] {
      opacity: .5;
      cursor: default;
    }
  }
</style>