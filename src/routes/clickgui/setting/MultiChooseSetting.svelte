<script lang="ts">
    import {createEventDispatcher} from "svelte";
    import type {ModuleSetting, MultiChooseSetting,} from "../../../integration/types";
    import {slide} from "svelte/transition";
    import {convertToSpacedString, spaceSeperatedNames} from "../../../theme/theme_config";
    import ExpandArrow from "./common/ExpandArrow.svelte";
    import {setItem} from "../../../integration/persistent_storage";
    import {flip} from "svelte/animate";
    import {SortableList} from "@jhubbardsf/svelte-sortablejs";

    export let setting: ModuleSetting;
    export let path: string;

    const cSetting = setting as MultiChooseSetting;
    const thisPath = `${path}.${cSetting.name}`;

    let errorValue: string | null = null;
    let timeoutId: ReturnType<typeof setTimeout>;
    let sortableRenderKey = 0;

    $: choices = cSetting.isOrderSensitive
        ? [...cSetting.value, ...cSetting.choices.filter(choice => !cSetting.value.includes(choice))]
        : cSetting.choices;

    const dispatch = createEventDispatcher();

    function setValue(value: string[]) {
        cSetting.value = value;
        setting = {...cSetting};
        dispatch("change");
    }

    function handleChange(v: string) {
        if (cSetting.value.includes(v)) {
            const filtered = cSetting.value.filter(item => item !== v);

            if (filtered.length === 0 && !cSetting.canBeNone) {
                // Doesn't remove the element because in this case the value will be empty
                // And indicate the value
                errorValue = v
                clearTimeout(timeoutId);
                timeoutId = setTimeout(() => errorValue = null, 300);

                return;
            }

            setValue(filtered);
        } else {
            setValue([...cSetting.value, v]);
        }
    }

    function handleSort(e: { oldDraggableIndex: number, newDraggableIndex: number }) {
        const value = [...cSetting.value];
        value.splice(e.newDraggableIndex, 0, ...value.splice(e.oldDraggableIndex, 1));
        setValue(value);
        sortableRenderKey++;
    }

    let expanded = localStorage.getItem(thisPath) === "true";

    $: setItem(thisPath, expanded.toString());

    function toggleExpanded() {
        expanded = !expanded;
    }
</script>

<!-- svelte-ignore a11y-click-events-have-key-events -->
<!-- svelte-ignore a11y-no-static-element-interactions -->
<div class="setting">
    <div class="head" class:expanded on:contextmenu|preventDefault={toggleExpanded}>
        <div class="title">{$spaceSeperatedNames ? convertToSpacedString(cSetting.name) : cSetting.name}</div>
        <div class="amount">{cSetting.value.length}/{cSetting.choices.length}</div>
        <ExpandArrow bind:expanded/>
    </div>

    {#if expanded}
        <div class="choices" class:ordered={cSetting.isOrderSensitive}
             transition:slide|global={{duration: 150, axis: "y"}}>
            {#key sortableRenderKey}
                <SortableList class="sortable" disabled={!cSetting.isOrderSensitive} draggable=".active"
                              forceFallback={true} fallbackTolerance={3} animation={150} onUpdate={handleSort}>
                    {#each choices as choice (choice)}
                        <div
                                class="choice"
                                class:active={cSetting.value.includes(choice)}
                                class:error={errorValue === choice}
                                animate:flip={{duration: 200}}
                                on:click={() => {
                                    handleChange(choice)
                                }}
                        >
                            {$spaceSeperatedNames ? convertToSpacedString(choice) : choice}
                        </div>
                    {/each}
                </SortableList>
            {/key}
        </div>
    {/if}
</div>

<style lang="scss">

  .setting {
    padding: 9px 0;
    color: var(--clickgui-text-color);
  }

  .title {
    color: var(--md-on-surface);
    font-size: 13px;
    font-weight: 500;
    line-height: 1.35;
  }

  .choice {
    padding: 5px 12px;
    border-radius: 999px;
    background-color: var(--clickgui-selection-chip-background-color);
    color: var(--clickgui-selection-chip-color);
    font-size: 12px;
    font-weight: 500;
    cursor: pointer;
    overflow-wrap: anywhere;
    transition: background-color 0.15s ease, color 0.15s ease;

    &:hover {
      background-color: var(--md-state-hover);
      color: var(--clickgui-text-color);
    }

    &.error {
      background-color: var(--clickgui-selection-chip-remove-background-color) !important;
      color: var(--clickgui-selection-chip-remove-color) !important;
    }

    &.active {
      background-color: var(--clickgui-selection-chip-selected-background-color);
      color: var(--clickgui-selection-chip-selected-color);
    }
  }

  .amount {
    padding-right: 2px;
    color: var(--md-on-surface-variant);
    font-weight: 500;
    font-size: 11px;
    font-variant-numeric: tabular-nums;
  }

  .head {
    display: grid;
    grid-template-columns: 1fr max-content max-content;
    align-items: center;
    transition: margin-bottom 0.2s ease;

    &.expanded {
      margin-bottom: 8px;
    }
  }

  .choices {
    margin: 2px 0 4px;
    border-left: solid 2px color-mix(in srgb, var(--accent-color) 30%, transparent);
    color: var(--clickgui-text-color);
    padding: 4px 4px 4px 12px;
    font-size: 12px;

    :global(.sortable) {
      display: flex;
      flex-wrap: wrap;
      gap: 6px;
    }

    &.ordered .choice.active {
      cursor: grab;
    }
  }
</style>
