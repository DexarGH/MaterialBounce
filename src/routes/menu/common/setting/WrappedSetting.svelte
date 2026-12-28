<script lang="ts">
    import type {BooleanSetting as TBooleanSetting, ModuleSetting,} from "../../../../integration/types";
    import {pop, popOut} from "../../../../util/motion";
    import SwitchSetting from "./SwitchSetting.svelte";
    import GenericSetting from "../../../clickgui/setting/common/GenericSetting.svelte";
    import {convertToSpacedString} from "../../../../theme/theme_config";
    import {escapeLayer} from "../../../../integration/escape";

    interface Props {
        value: NesterSetting,
        path: string
    }

    interface NesterSetting {
        name: string;
        valueType: string;
        value: ModuleSetting[];
    }

    const {value = $bindable(), path}: Props = $props();

    const enabledSetting = value.value[0] as TBooleanSetting;

    let expanded = $state(false);
    let wrappedSettingElement: HTMLElement;
    let headerElement: HTMLElement;

    function handleWrapperClick(e: MouseEvent) {
        if (!expanded) {
            expanded = true;
        } else {
            expanded = !headerElement.contains(e.target as Node);
        }
    }

    function handleWindowClick(e: MouseEvent) {
        if (!wrappedSettingElement) return;

        const node = e.target as HTMLElement;

        if (!wrappedSettingElement.contains(node)
            && !node.classList.contains("option")) { // Don't close when a select option is pressed
            expanded = false;
        }
    }

    const layer = escapeLayer(() => expanded = false);
    $effect(() => layer.setOpen(expanded));
</script>

<svelte:window on:click={handleWindowClick}/>

<!-- svelte-ignore a11y_click_events_have_key_events -->
<!-- svelte-ignore a11y_no_static_element_interactions -->
<div class="wrapped-setting" class:expanded class:has-nested-settings={value.value.length > 0}
     onclick={handleWrapperClick} bind:this={wrappedSettingElement}>
    <div class="header" bind:this={headerElement}>
        {#if value.valueType === "TOGGLEABLE"}
            <SwitchSetting title={convertToSpacedString(value.name)} bind:value={enabledSetting.value}/>
        {:else if value.valueType === "CONFIGURABLE"}
            <span class="configurable-title">{convertToSpacedString(value.name)}</span>
        {:else }
            Unsupported value type {value.valueType}
        {/if}
        {#if value.value.length > 0}
            <img src="img/menu/icon-select-arrow.svg" alt="expand">
        {/if}
    </div>

    {#if expanded && value.value.length > 0}
        <div class="nested-settings" in:pop|global={{y: -4, from: 0.98, duration: 340}} out:popOut|global={{y: -2, from: 0.99, duration: 130}}>
            {#each value.value as setting, i (setting.name)}
                <GenericSetting {path} bind:setting={value.value[i]} on:change/>
            {/each}
        </div>
    {/if}
</div>

<style lang="scss">

  .configurable-title {
    color: var(--md-on-surface);
    font-size: 16px;
    font-weight: 500;
  }

  .wrapped-setting {
    position: relative;
    min-width: 300px;

    &.expanded {
      .header {
        border-radius: 22px 22px 0 0;
      }
    }

    &.has-nested-settings {
      cursor: pointer;

      .header {
        background-color: var(--md-surface-container-high);
        border: 1px solid var(--md-outline-variant);
        padding: 10px 16px;
        display: flex;
        column-gap: 16px;
        align-items: center;
        justify-content: space-between;
        border-radius: 22px;
        transition: border-radius .2s ease, background-color .18s ease;

        &:hover {
          background-color: var(--md-surface-container-highest);
        }
      }
    }
  }

  .nested-settings {
    position: absolute;
    z-index: 1000;
    box-sizing: border-box;
    border-radius: 0 0 22px 22px;
    background-color: var(--md-surface-container);
    border: 1px solid var(--md-outline-variant);
    border-top: none;
    padding: 8px 12px;
    zoom: 1.5;
    width: 100%;
    box-shadow: 0 8px 24px rgba(0, 0, 0, .35);
  }
</style>

