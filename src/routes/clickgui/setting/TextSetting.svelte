<script lang="ts">
    import {createEventDispatcher} from "svelte";
    import type {ModuleSetting, TextSetting,} from "../../../integration/types";
    import {convertToSpacedString, spaceSeperatedNames} from "../../../theme/theme_config";

    export let setting: ModuleSetting;

    const cSetting = setting as TextSetting;

    const dispatch = createEventDispatcher();

    function handleChange() {
        setting = {...cSetting};
        dispatch("change");
    }
</script>

<div class="setting">
    <div class="name">{$spaceSeperatedNames ? convertToSpacedString(cSetting.name) : cSetting.name}</div>
    <input type="text" class="value" spellcheck="false"
           placeholder={$spaceSeperatedNames ? convertToSpacedString(cSetting.name) : cSetting.name}
           bind:value={cSetting.value}
           on:input={handleChange}
    >
</div>

<style lang="scss">

  .setting {
    padding: 9px 0;
  }

  .name {
    font-weight: 500;
    color: var(--md-on-surface);
    font-size: 12.5px;
    margin-bottom: 6px;
  }

  .value {
    width: 100%;
    padding: 9px 12px;
    border: 1px solid var(--md-outline-variant);
    border-radius: 18px;
    background-color: var(--clickgui-input-background-color);
    color: var(--md-on-surface);
    font-family: ui-monospace, "SFMono-Regular", Menlo, Consolas, monospace;
    font-size: 12px;
    line-height: 1.4;
    outline: none;
    transition: border-color 0.15s ease, background-color 0.15s ease;

    &::placeholder {
      color: color-mix(in srgb, var(--md-on-surface-variant) 65%, transparent);
    }

    &:focus {
      border-color: var(--md-primary);
    }

    &::-webkit-scrollbar {
      background-color: transparent;
    }
  }
</style>
