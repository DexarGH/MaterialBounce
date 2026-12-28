<script lang="ts">
    export let vertical = false;
</script>

<div class="button-container" class:vertical>
    <slot />
</div>

<style lang="scss">

    .button-container {
      background-color: color-mix(in srgb, var(--md-surface-container-high) 82%, transparent);
      padding: 16px 24px;
      width: max-content;
      border-radius: 30px;
      display: flex;
      column-gap: 16px;
      border: 1px solid var(--md-outline-variant);

      &.vertical {
        flex-direction: column;
        row-gap: 16px;
        padding: 24px 16px;
      }
    }
</style>
