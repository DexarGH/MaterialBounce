<script lang="ts">
    import {createEventDispatcher} from "svelte";

    export let title: string;
    export let icon: string;
    export let disabled = false;

    const dispatch = createEventDispatcher();
</script>

<!-- svelte-ignore a11y-click-events-have-key-events -->
<!-- svelte-ignore a11y-no-static-element-interactions -->
<button class="icon-text-button" on:click={() => dispatch("click")} {disabled}>
    <div class="icon">
        <img src="img/menu/{icon}" alt={title}>
    </div>
    <div class="title">{title}</div>
</button>

<style lang="scss">

    .icon-text-button {
      display: flex;
      border: none;
      border-radius: 34px;
      align-items: center;
      overflow: hidden;
      background-color: var(--md-secondary-container);
      color: var(--md-on-secondary-container);
      transition: background-color .25s ease, opacity .25s ease, transform .376s var(--ios-bouncy);

      &:not([disabled]):hover {
        transform: translateY(-1px);
        background-color: color-mix(in srgb, var(--md-on-secondary-container) 10%, var(--md-secondary-container));
        cursor: pointer;
      }

      &:not([disabled]):active {
        transform: scale(.95);
        transition-duration: .12s;
      }

      &[disabled] {
        opacity: .5;
        cursor: default;
      }
    }

    .icon {
      height: 52px;
      width: 52px;
      background-color: var(--menu-icon-text-button-icon-background-color);
      display: flex;
      align-items: center;
      justify-content: center;

      img {
        width: 24px;
        height: 24px;
      }
    }

    .title {
      font-size: 16px;
      font-weight: 600;
      color: inherit;
      padding: 0 24px;
    }
</style>