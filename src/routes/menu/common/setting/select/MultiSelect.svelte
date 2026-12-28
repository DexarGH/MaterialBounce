<script lang="ts">
    import {slide} from "svelte/transition";
    import {createEventDispatcher} from "svelte";
    import GenericSelect from "./GenericSelect.svelte";

    export let options: string[];
    export let values: string[];
    export let title: string;

    const dispatch = createEventDispatcher<{
        change: { values: string[] }
    }>();

    function handleOptionClick(o: string) {
        if (values.includes(o)) {
            values = values.filter(v => v !== o);
        } else {
            values = [...values, o]
        }
        dispatch("change", {values});
    }
</script>

<!-- svelte-ignore a11y-click-events-have-key-events -->
<!-- svelte-ignore a11y-no-static-element-interactions -->
<GenericSelect closeOnInternalClick={false}>
    <svelte:fragment slot="title">
        {title}
    </svelte:fragment>

    <svelte:fragment slot="options">
        {#each options as o}
            <div on:click={() => handleOptionClick(o)} class="option" class:active={values.includes(o)}
                 transition:slide|global={{ duration: 140 }}>
                <span>{o}</span>
            </div>
        {/each}
    </svelte:fragment>
</GenericSelect>

<style lang="scss">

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
