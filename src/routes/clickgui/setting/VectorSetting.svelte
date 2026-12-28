<script lang="ts">
    import {createEventDispatcher} from "svelte";
    import type {BlockHitResult, ModuleSetting, Setting, Vec, Vec3Setting, VecAxis} from "../../../integration/types";
    import {convertToSpacedString, spaceSeperatedNames} from "../../../theme/theme_config";
    import {getCrosshairData, getPlayerData} from "../../../integration/rest";

    export let setting: ModuleSetting;
    export let vecAxes: VecAxis[];
    export let step: number;

    const cSetting = setting as Setting<Vec<typeof vecAxes[number]>>;
    const useLocateButton = (setting as Vec3Setting).useLocateButton ?? false;

    const dispatch = createEventDispatcher();

    function handleChange() {
        setting = {...cSetting};
        dispatch("change");
    }

    async function locate() {
        const hitResult = await getCrosshairData();

        if (hitResult.type === "block") {
            const blockHitResult = hitResult as BlockHitResult;
            (cSetting as Vec3Setting).value = blockHitResult.blockPos;
        } else {
            const playerData = await getPlayerData();
            (cSetting as Vec3Setting).value = playerData.blockPosition;
        }
        handleChange();
    }
</script>

<div class="setting">
    <div class="name">{$spaceSeperatedNames ? convertToSpacedString(cSetting.name) : cSetting.name}</div>
    <div class="input-group"
         style="grid-template-columns: repeat({vecAxes.length}, 1fr) {useLocateButton ? '34px' : ''}">
        {#each vecAxes as axis (axis)}
            <input
                    type="number"
                    {step}
                    class="value"
                    spellcheck="false"
                    placeholder={axis.toUpperCase()}
                    bind:value={cSetting.value[axis]}
                    on:input={handleChange}
            />
        {/each}
        {#if useLocateButton}
            <button class="locate-btn" on:click={locate} title="Locate">&#x2299;</button>
        {/if}
    </div>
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

  .input-group {
    display: grid;
    column-gap: 6px;

    input.value {
      width: 100%;
      height: 34px;
      padding: 0 9px;
      border: 1px solid var(--md-outline-variant);
      border-radius: 16px;
      background-color: var(--clickgui-input-background-color);
      color: var(--md-on-surface);
      font-family: ui-monospace, "SFMono-Regular", Menlo, Consolas, monospace;
      font-size: 12px;
      text-align: center;
      outline: none;
      appearance: textfield;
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

      /* Hide the number input spinner buttons */
      &::-webkit-outer-spin-button,
      &::-webkit-inner-spin-button {
        -webkit-appearance: none;
        margin: 0;
      }
    }

    .locate-btn {
      display: flex;
      align-items: center;
      justify-content: center;
      width: 34px;
      height: 34px;
      padding: 0;
      border: none;
      border-radius: 50%;
      background-color: var(--md-secondary-container);
      color: var(--md-on-secondary-container);
      font-size: 15px;
      line-height: 1;
      cursor: pointer;
      transition: background-color 0.15s ease, color 0.15s ease;

      &:hover {
        background-color: color-mix(in srgb, var(--md-secondary-container) 86%, var(--md-on-surface));
      }
    }
  }
</style>
