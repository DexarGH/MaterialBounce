<script lang="ts">
    import {createEventDispatcher, tick} from "svelte";
    import {convertToSpacedString, spaceSeperatedNames} from "../../../../theme/theme_config";
    import {escapeLayer} from "../../../../integration/escape";

    export let name: string | null;
    export let options: string[];
    export let value: string;

    const dispatch = createEventDispatcher();

    let expanded = false;
    let dropdownHead: HTMLElement;
    let optionsStyle = "";

    function portal(node: HTMLElement) {
        document.body.appendChild(node);

        return {
            destroy: () => node.remove()
        };
    }

    function windowClickHide(e: MouseEvent) {
        if (!dropdownHead.contains(e.target as Node)) {
            expanded = false;
        }
    }

    function updateValue(v: string) {
        value = v;
        expanded = false;
        dispatch("change");
    }

    async function toggleExpanded() {
        expanded = !expanded;
        if (!expanded) {
            return;
        }

        await tick();
        updateOptionsPosition();
    }

    function updateOptionsPosition() {
        if (!expanded) {
            return;
        }

        const bounds = dropdownHead.getBoundingClientRect();
        const scale = bounds.width / dropdownHead.offsetWidth;
        optionsStyle = [
            `left: ${bounds.left}px`,
            `top: ${bounds.bottom}px`,
            `width: ${dropdownHead.offsetWidth}px`,
            `--dropdown-scale: ${scale}`
        ].join(";");
    }

    function closeDropdown() {
        expanded = false;
    }

    const layer = escapeLayer(closeDropdown);
    $: layer.setOpen(expanded);
</script>

<svelte:window
        on:click={windowClickHide}
        on:resize={updateOptionsPosition}
        on:scroll|capture={closeDropdown}
/>
<!-- svelte-ignore a11y-click-events-have-key-events -->
<!-- svelte-ignore a11y-no-static-element-interactions -->
<div class="dropdown" class:expanded>
    <div class="head" bind:this={dropdownHead} on:click={toggleExpanded}>
        {#if name !== null}
            <span class="text">{$spaceSeperatedNames ? convertToSpacedString(name) : name}
                &bull; {$spaceSeperatedNames ? convertToSpacedString(value) : value}</span>
        {:else}
            <span class="text">{$spaceSeperatedNames ? convertToSpacedString(value) : value}</span>
        {/if}
    </div>

    {#if expanded}
        <div class="options" style={optionsStyle} use:portal>
            {#each options as o (o)}
                <div
                        class="option"
                        class:active={o === value}
                        on:click={() => updateValue(o)}
                >
                    {$spaceSeperatedNames ? convertToSpacedString(o) : o}
                </div>
            {/each}
        </div>
    {/if}
</div>

<style lang="scss">
  @use "../../icon-settings-expand" as *;

  .dropdown {
    position: relative;

    &.expanded {
      .text::after {
        transform: translateY(calc(-50% - 1px)) rotate(180deg);
        opacity: 1;
      }

      .head {
        border-radius: 18px 18px 0 0;
        border-color: color-mix(in srgb, var(--md-outline-variant) 60%, transparent);
      }
    }
  }

  .head {
    display: flex;
    align-items: center;
    position: relative;
    padding: 9px 12px;
    border: 1px solid var(--clickgui-dropdown-border-color);
    border-radius: 18px;
    background-color: var(--clickgui-dropdown-trigger-background-color);
    cursor: pointer;
    transition: border-color 0.15s ease, background-color 0.15s ease,
      border-radius 0.15s ease;

    &:hover {
      border-color: color-mix(in srgb, var(--md-primary) 55%, var(--md-outline-variant));
    }

    .text {
      flex: 1;
      min-width: 0;
      margin-right: 22px;
      font-weight: 500;
      font-size: 12.5px;
      color: var(--md-on-surface);
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
    }

    .text::after {
      @include icon-settings-expand($size: 9px, $right: 10px, $rotate: 0deg);
    }
  }

  .options {
    --dropdown-scale: 1;

    position: fixed;
    z-index: 999999;
    box-sizing: border-box;
    display: flex;
    flex-direction: column;
    gap: 2px;
    max-height: 60vh;
    padding: 6px;
    overflow-y: auto;
    border: 1px solid var(--clickgui-dropdown-border-color);
    border-top-color: color-mix(in srgb, var(--md-outline-variant) 45%, transparent);
    border-radius: 0 0 20px 20px;
    background-color: var(--clickgui-dropdown-background-color);
    box-shadow: var(--md-elevation-2);
    transform: scale(var(--dropdown-scale));
    transform-origin: top left;

    .option {
      padding: 8px 10px;
      border-radius: 14px;
      color: var(--clickgui-dropdown-option-color);
      font-size: 12.5px;
      font-weight: 500;
      text-align: left;
      cursor: pointer;
      transition: background-color 0.15s ease, color 0.15s ease;

      &:hover {
        background-color: var(--md-state-hover);
        color: var(--clickgui-dropdown-option-hover-color);
      }

      &.active {
        background-color: var(--md-secondary-container);
        color: var(--clickgui-dropdown-option-selected-color);
      }
    }
  }
</style>
