<script lang="ts">
    import {assetUrl} from "../../../../integration/util";

    export let max: number;
    export let value: number;
    export let color: string;
    export let alignRight: boolean;
    export let label: string | null = null;
    export let icon: string | null = null;
    export let iconColor: string | null = null;

    $: progress = max > 0 ? Math.min(1, Math.max(0, value / max)) : 0;
    $: iconStyle = icon
        ? (() => {
            const url = assetUrl(`img/hud/hotbar/icon-${icon}.svg`);
            return `-webkit-mask-image: url('${url}'); mask-image: url('${url}'); background-color: ${iconColor ?? color};`;
        })()
        : "";
</script>

<div class="progress" class:align-right={alignRight}>
    {#if icon}
        <span class="icon" aria-hidden="true" style={iconStyle}></span>
    {/if}
    {#if label}
        <span class="label">{label}</span>
    {/if}
    <div class="bar" aria-hidden="true">
        <div class="bar-fill" style="width: {progress * 100}%; background-color: {color};"></div>
    </div>
</div>

<style lang="scss">
  .progress {
    display: flex;
    align-items: center;
    gap: 7px;
    width: 100%;
    min-width: 0;
    height: 28px;
    padding: 0 8px;
    border-radius: 10px;
    background-color: var(--hotbar-status-background-color);
    box-shadow: inset 0 0 0 1px color-mix(in srgb, var(--md-outline) 22%, transparent);

    &.align-right {
      flex-direction: row-reverse;
    }
  }

  .icon {
    flex: 0 0 16px;
    width: 16px;
    height: 16px;
    -webkit-mask-position: center;
    mask-position: center;
    -webkit-mask-repeat: no-repeat;
    mask-repeat: no-repeat;
    -webkit-mask-size: contain;
    mask-size: contain;
  }

  .label {
    flex: 0 0 auto;
    color: var(--hotbar-text-color);
    font-size: 13px;
    font-weight: 600;
    font-variant-numeric: tabular-nums;
    line-height: 1;
    white-space: nowrap;
  }

  .bar {
    position: relative;
    flex: 1 1 auto;
    min-width: 0;
    height: 7px;
    overflow: hidden;
    border-radius: 999px;
    background-color: color-mix(in srgb, var(--md-on-surface) 12%, transparent);
  }

  .bar-fill {
    height: 100%;
    border-radius: inherit;
    transition: width 150ms ease;
  }
</style>
