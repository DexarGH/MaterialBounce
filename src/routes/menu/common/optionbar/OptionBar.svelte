<script lang="ts">
    import {fly} from "svelte/transition";
</script>

<div class="option-bar" in:fly|global={{duration: 180, x: 40}}>
    <slot />
</div>

<style lang="scss">

    .option-bar {
      background-color: color-mix(in srgb, var(--md-surface-container-high) 82%, transparent);
      padding: 12px 20px;
      display: flex;
      border-radius: 30px;
      align-items: center;
      column-gap: 20px;
      margin-bottom: 22px;
      border: 1px solid var(--md-outline-variant);
    }
</style>
