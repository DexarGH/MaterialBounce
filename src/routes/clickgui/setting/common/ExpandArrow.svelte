<script lang="ts">
    import {createEventDispatcher} from "svelte";

    export let expanded: boolean;

    const dispatch = createEventDispatcher();

    function handleClick() {
        expanded = !expanded;
        dispatch("click");
    }
</script>

<!-- svelte-ignore a11y_consider_explicit_label -->
<button class="arrow" class:expanded on:click={handleClick}
></button>

<style lang="scss">
  @use "../../icon-settings-expand" as *;

  .arrow {
    position: relative;
    display: flex;
    align-items: center;
    justify-content: center;
    flex: none;
    width: 28px;
    height: 28px;
    margin-left: 2px;
    padding: 0;
    border: none;
    border-radius: 50%;
    background-color: transparent;
    cursor: pointer;
    transition: background-color 0.15s ease;

    &:hover {
      background-color: var(--md-state-hover);
    }

    &::after {
      @include icon-settings-expand($size: 10px, $right: 9px);
    }

    &.expanded::after {
      transform: translateY(calc(-50% - 1px)) rotate(0);
      opacity: 1;
    }
  }
</style>
