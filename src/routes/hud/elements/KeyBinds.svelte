<script lang="ts">
    import {onMount} from "svelte";
    import {getModules} from "../../../integration/rest";
    import {listen} from "../../../integration/ws";
    import {convertToSpacedString, spaceSeperatedNames} from "../../../theme/theme_config";
    import type {Module} from "../../../integration/types";
    import {UNKNOWN_KEY} from "../../../util/utils";
    import {assetUrl} from "../../../integration/util";
    import BindDisplay from "../../clickgui/setting/bind/BindDisplay.svelte";

    const CATEGORY_ICONS = new Set([
        "combat",
        "exploit",
        "fun",
        "misc",
        "movement",
        "player",
        "render",
        "world"
    ]);

    let modules: Module[] = $state([]);

    function categoryIconPath(category: string): string {
        const normalized = (category ?? "").toLowerCase();
        return `img/hud/tabgui/${CATEGORY_ICONS.has(normalized) ? normalized : "misc"}.svg`;
    }

    function categoryIconStyle(category: string): string {
        const url = assetUrl(categoryIconPath(category));
        return `-webkit-mask-image: url('${url}'); mask-image: url('${url}');`;
    }

    async function updateModulesWithBinds() {
        modules = (await getModules()).filter(
            m => m.keyBind.boundKey !== UNKNOWN_KEY && m.name !== "ClickGUI"
        );
    }

    listen("moduleToggle", updateModulesWithBinds);
    listen("valueChanged", async (e) => {
        if (e.value.name === "Bind") {
            await updateModulesWithBinds();
        }
    })

    onMount(async () => {
        await updateModulesWithBinds();
    });
</script>

<div class="keybinds">
    <div class="header">
        <span class="title">Keybinds</span>
    </div>
    <div class="card">
        {#each modules as m (m.name)}
            <div class="row" class:enabled={m.enabled}>
                <span class="category-icon" aria-hidden="true" style={categoryIconStyle(m.category)}></span>
                <span class="module-name">{$spaceSeperatedNames ? convertToSpacedString(m.name) : m.name}</span>
                <span class="key-bind" class:muted={!m.enabled}>
                    <BindDisplay boundKey={m.keyBind.boundKey} modifiers={m.keyBind.modifiers}/>
                </span>
            </div>
        {:else}
            <div class="no-binds">No key bindings</div>
        {/each}
    </div>
</div>

<style lang="scss">
  .keybinds {
    display: inline-flex;
    flex-direction: column;
    align-items: center;
    gap: 5px;
    width: max-content;
    max-width: 230px;
    font-family: inherit;
    font-size: 13px;
    line-height: 1.25;
  }

  .header {
    padding: 4px 12px;
    border: 1px solid color-mix(in srgb, var(--md-primary) 24%, transparent);
    border-radius: 999px;
    background-color: var(--md-secondary-container);
    box-shadow: var(--md-elevation-1);
    color: var(--md-on-secondary-container);
    font-size: 12px;
    font-weight: 600;
    letter-spacing: 0.15px;
    line-height: 1.2;
    white-space: nowrap;
  }

  .card {
    display: flex;
    flex-direction: column;
    gap: 1px;
    min-width: 160px;
    max-width: 100%;
    padding: 4px;
    border: 1px solid color-mix(in srgb, var(--md-outline) 22%, transparent);
    border-radius: 12px;
    background-color: color-mix(in srgb, var(--md-surface-container-high) 86%, transparent);
    box-shadow: var(--md-elevation-2);
  }

  .row {
    display: flex;
    align-items: center;
    gap: 7px;
    min-width: 0;
    padding: 4px 7px;
    border-radius: 8px;

    &.enabled {
      .category-icon {
        background-color: var(--success-color);
      }

      .module-name {
        color: var(--success-color);
        font-weight: 600;
      }
    }
  }

  .category-icon {
    display: inline-block;
    flex: 0 0 16px;
    width: 16px;
    height: 16px;
    background-color: var(--md-on-surface-variant);
    -webkit-mask-position: center;
    mask-position: center;
    -webkit-mask-repeat: no-repeat;
    mask-repeat: no-repeat;
    -webkit-mask-size: contain;
    mask-size: contain;
  }

  .module-name {
    flex: 1 1 auto;
    min-width: 0;
    overflow: hidden;
    color: var(--md-on-surface);
    font-weight: 500;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  .key-bind {
    display: inline-flex;
    align-items: center;
    flex: 0 0 auto;
    min-width: max-content;
    padding: 2px 7px;
    border-radius: 6px;
    background-color: var(--md-secondary-container);
    color: var(--md-on-secondary-container);
    font-size: 11px;
    font-weight: 600;
    line-height: 1.3;
    white-space: nowrap;

    &.muted {
      background-color: color-mix(in srgb, var(--md-surface-container-highest) 92%, transparent);
      color: var(--md-on-surface-variant);
      font-weight: 500;
    }

    :global(.boundKey) {
      font-weight: 600;
    }

    :global(.modifier:after) {
      margin-left: 1px;
      color: color-mix(in srgb, currentColor 70%, transparent);
      font-family: inherit;
    }
  }

  .no-binds {
    padding: 4px 3px;
    color: var(--md-on-surface-variant);
    font-size: 12px;
    font-style: italic;
  }
</style>
