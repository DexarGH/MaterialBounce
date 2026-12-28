<script lang="ts">

    import type {HudComponentCatalogEntry} from "../../../../../integration/types";
    import {convertToSpacedString, spaceSeperatedNames} from "../../../../../theme/theme_config";

    interface Props {
        component: HudComponentCatalogEntry,
        onselect: (component: HudComponentCatalogEntry) => void
    }

    const {component, onselect}: Props = $props();
</script>

<button
        type="button"
        class="drawer-hud-component"
        disabled={!component.canAdd}
        onclick={() => onselect(component)}
>
    <span class="name">{$spaceSeperatedNames ? convertToSpacedString(component.name) : component.name}</span>
    <span class="description">{component.description}</span>
</button>

<style lang="scss">
  .drawer-hud-component {
    all: unset;
    display: block;
    box-sizing: border-box;
    width: 100%;
    background-color: var(--md-surface-container-high);
    border: 1px solid var(--md-outline-variant);
    padding: 10px 12px;
    border-radius: 18px;
    cursor: pointer;
    transition: background-color .18s ease, border-color .18s ease;

    &:disabled {
      opacity: 0.5;
      cursor: default;
    }

    &:not(:disabled):hover {
      background-color: var(--md-surface-container-highest);
      border-color: var(--md-outline);
    }
  }

  .name {
    color: var(--md-on-surface);
    font-weight: 600;
    margin-bottom: 4px;
    font-size: 13px;
    display: block;
  }

  .description {
    color: var(--md-on-surface-variant);
    font-size: 12px;
    font-weight: 500;
    display: block;
  }
</style>
