<script lang="ts">
    import {slide} from "svelte/transition";
    import {createEventDispatcher} from "svelte";
    import GenericSelect from "./GenericSelect.svelte";

    export let options: string[];
    export let value: string;
    export let title: string;

    const dispatch = createEventDispatcher<{
        change: { value: string }
    }>();

    function handleOptionClick(o: string) {
        value = o;
        dispatch("change", {value: o});
    }
</script>

<!-- svelte-ignore a11y-click-events-have-key-events -->
<!-- svelte-ignore a11y-no-static-element-interactions -->
<GenericSelect closeOnInternalClick={true}>
    <span slot="title"><span class="title">{title}</span> {value}</span>

    <svelte:fragment slot="options">
        {#each options as o}
            <div on:click={() => handleOptionClick(o)} class="option" class:active={o === value}
                 transition:slide|global={{ duration: 140 }}>{o}</div>
        {/each}
    </svelte:fragment>
</GenericSelect>

<style lang="scss">

  .title {
    font-weight: 600;
    color: var(--md-on-surface-variant);
  }

  .option {
    font-weight: 500;
    color: var(--md-on-surface-variant);
    font-size: 14px;
    padding: 10px 16px;
    margin: 0 4px;
    border-radius: 16px;
    transition: background-color .15s ease, color .15s ease;

    &:hover {
      background-color: color-mix(in srgb, var(--md-on-surface) 8%, transparent);
      color: var(--md-on-surface);
    }

    &.active {
      background-color: var(--md-secondary-container);
      color: var(--md-on-secondary-container);
      font-weight: 600;
    }
  }
</style>
