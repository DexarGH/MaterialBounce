<script lang="ts">
    import {createEventDispatcher} from "svelte";

    export let value: number;
    export let valueType: "int" | "float";

    let inputElement: HTMLElement;
    let inputValue = "";

    $: {
        if (document.activeElement !== inputElement) {
            inputValue = value.toString();
        }
    }

    const dispatch = createEventDispatcher<{
        change: { value: number }
    }>();

    function handleInput() {
        let parsed: number;
        if (valueType === "float") {
            parsed = parseFloat(inputValue);
        } else {
            parsed = parseInt(inputValue);
        }

        if (!isNaN(parsed)) {
            dispatch("change", {value: parsed});
        }
    }

    function handleKeyDown(e: KeyboardEvent) {
        if (e.key === "Enter") {
            e.preventDefault();
        }
    }
</script>

<!-- svelte-ignore a11y-no-static-element-interactions -->
<span contenteditable="true" class="value" bind:innerText={inputValue} on:input={handleInput} on:keydown={handleKeyDown} bind:this={inputElement}></span>

<style lang="scss">

  .value {
    display: inline-block;
    min-width: 32px;
    padding: 3px 8px;
    border: none;
    border-radius: 14px;
    background-color: color-mix(in srgb, var(--md-on-surface) 9%, transparent);
    color: var(--md-on-surface);
    font-family: inherit;
    font-weight: 600;
    font-size: 12px;
    font-variant-numeric: tabular-nums;
    text-align: center;
    cursor: text;
    transition: background-color 0.15s ease;

    &:hover {
      background-color: color-mix(in srgb, var(--md-on-surface) 13%, transparent);
    }

    &:focus {
      background-color: color-mix(in srgb, var(--accent-color) 20%, transparent);
    }
  }
</style>