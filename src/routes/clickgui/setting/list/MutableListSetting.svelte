<script lang="ts">
    import type {ListSetting, ModuleSetting} from "../../../../integration/types";
    import {convertToSpacedString, spaceSeperatedNames} from "../../../../theme/theme_config";
    import {createEventDispatcher} from "svelte";
    import SettingButton from "../common/SettingButton.svelte";
    import RemovableItem from "../common/RemovableItem.svelte";

    export let setting: ModuleSetting;

    const cSetting = setting as ListSetting;

    const dispatch = createEventDispatcher();

    function handleChange() {
        setting = {...cSetting};
        dispatch("change");
    }

    function removeValueIndex(index: number) {
        cSetting.value.splice(index, 1);
        cSetting.value = cSetting.value;
        handleChange();
    }

    function addValueIndex() {
        cSetting.value = ["", ...cSetting.value];
        handleChange();
    }
</script>

<div class="setting">
    <div class="name">{$spaceSeperatedNames ? convertToSpacedString(cSetting.name) : cSetting.name}</div>
    <SettingButton value="Add value" on:click={addValueIndex} />
    {#if cSetting.value.length > 0}
        <div class="inputs">
            {#each cSetting.value as _, index}
                <RemovableItem on:remove={() => removeValueIndex(index)}>
                    <input type="text" class="value" spellcheck="false" placeholder={setting.name} bind:value={cSetting.value[index]}
                           on:input={handleChange}>
                </RemovableItem>
            {/each}
        </div>
    {/if}
</div>

<style lang="scss">
  .setting {
    padding: 9px 0;
  }

  .inputs {
    display: flex;
    flex-direction: column;
    row-gap: 8px;
    margin-top: 8px;
  }

  .name {
    font-weight: 600;
    color: var(--md-on-surface);
    font-size: 13px;
    margin-bottom: 6px;
  }

  .value {
    width: 100%;
    box-sizing: border-box;
    background-color: var(--md-surface-container-high);
    font-family: monospace;
    font-size: 12px;
    color: var(--md-on-surface);
    border: 1px solid var(--md-outline-variant);
    padding: 8px 10px;
    border-radius: 16px;
    outline: none;
    transition: border-color .18s ease, background-color .18s ease;

    &:focus {
      border-color: var(--md-primary);
      background-color: var(--md-surface-container-highest);
    }

    &::-webkit-scrollbar {
      background-color: transparent;
    }
  }
</style>
