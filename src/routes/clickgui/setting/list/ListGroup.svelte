<script lang="ts">
    import {createEventDispatcher} from "svelte";
    import {SortableList} from "@jhubbardsf/svelte-sortablejs";
    import type {NamedItem} from "../../../../integration/types";
    import ExpandArrow from "../common/ExpandArrow.svelte";
    import Swatch from "../common/Swatch.svelte";
    import ListItem from "./ListItem.svelte";

    export let group: NamedItem;
    export let selected: string[];
    export let sortable: boolean;
    export let expanded: boolean;

    const dispatch = createEventDispatcher<{
        expand: void,
        toggle: { values: string[], enabled: boolean },
        sort: string[],
    }>();

    let sortableRenderKey = 0;
    let hovered: NamedItem | undefined;

    $: members = group.members ?? [];
    $: ticked = group.declared && selected.includes(group.value)
        ? members
        : selected.flatMap(value => members.find(member => member.value === value) ?? []);
    $: complete = ticked.length === members.length;

    function handleSort(e: { oldDraggableIndex: number, newDraggableIndex: number }) {
        const sorted = ticked.map(member => member.value);
        sorted.splice(e.newDraggableIndex, 0, ...sorted.splice(e.oldDraggableIndex, 1));
        sortableRenderKey++;
        dispatch("sort", sorted);
    }
</script>

<div class="group">
    <ListItem value={group.value} name={group.name} icon={group.icon} grayscale enabled={false}
              showEnabledState={false} on:toggle={() => dispatch("expand")}>
        <span class="detail">{(expanded && hovered?.name) || `${ticked.length}/${members.length}`}</span>
        <ExpandArrow {expanded}/>
        <button class="tick" class:partial={ticked.length > 0 && !complete}
                on:click|stopPropagation={() => dispatch("toggle", {
                    values: members.map(member => member.value),
                    enabled: !complete,
                })}>
            {#if ticked.length > 0}
                <img src="img/clickgui/icon-tick-checked.svg" alt="enabled">
            {:else}
                <img src="img/clickgui/icon-tick.svg" alt="disabled">
            {/if}
        </button>
    </ListItem>

    {#if expanded}
        {#key sortableRenderKey}
            <SortableList class="list-group-members" disabled={!sortable} draggable=".selected" forceFallback={true}
                          fallbackOnBody={true} fallbackTolerance={3} animation={150} onUpdate={handleSort}>
                {#each [...ticked, ...members.filter(member => !ticked.includes(member))] as member (member.value)}
                    {@const enabled = ticked.includes(member)}
                    <Swatch name={member.name} icon={member.icon} selected={enabled} dimmed={!enabled}
                            on:mouseenter={() => hovered = member} on:mouseleave={() => hovered = undefined}
                            on:click={() => dispatch("toggle", {values: [member.value], enabled: !enabled})}/>
                {/each}
            </SortableList>
        {/key}
    {/if}
</div>

<style lang="scss">
  .group {
    min-width: 0;
  }

  .detail {
    font-size: 11px;
    color: var(--md-on-surface-variant);
    white-space: nowrap;
  }

  .tick {
    display: flex;
    padding: 2px;
    border: none;
    border-radius: 12px;
    background-color: transparent;
    cursor: pointer;
    transition: background-color .15s ease;

    &:hover {
      background-color: color-mix(in srgb, var(--md-on-surface) 8%, transparent);
    }

    &.partial {
      opacity: 0.5;
    }
  }

  .group :global(.list-group-members) {
    display: flex;
    flex-wrap: wrap;
    gap: 4px;
    margin: 2px 4px 6px 8px;
    padding: 4px 0 4px 10px;
    border-left: solid 2px var(--clickgui-setting-group-border-color);
  }
</style>
