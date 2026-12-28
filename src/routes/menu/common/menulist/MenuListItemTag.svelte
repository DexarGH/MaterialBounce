<script lang="ts">
    export let text: string;
    export let variant: "default" | "error" = "default";
</script>

<div class="tag" class:error={variant === "error"}>
    {text}
</div>

<style lang="scss">

  .tag {
    background-color: var(--md-secondary-container);
    color: var(--md-on-secondary-container);
    font-size: 11px;
    font-weight: 600;
    letter-spacing: .02em;
    padding: 4px 10px;
    border-radius: 999px;
    margin-left: 10px;
    transition: ease color .2s, ease background-color .2s;

    &.error {
      background-color: color-mix(in srgb, var(--md-error) 16%, transparent);
      color: var(--md-error);
      border: 1px solid var(--md-error);
    }
  }
</style>
