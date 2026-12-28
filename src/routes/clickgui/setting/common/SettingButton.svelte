<script lang="ts">
    export let value: string;
</script>

<button class="setting-button" on:click>{value}</button>

<style lang="scss">
  .setting-button {
    width: 100%;
    padding: 9px 14px;
    border: none;
    border-radius: 999px;
    font-family: inherit;
    font-weight: 600;
    font-size: 12.5px;
    color: var(--md-on-secondary-container);
    background-color: var(--md-secondary-container);
    cursor: pointer;
    transition: background-color 0.15s ease, color 0.15s ease;

    &:hover {
      background-color: color-mix(in srgb, var(--md-secondary-container) 86%, var(--md-on-surface));
    }
  }
</style>
