<script lang="ts">
    import {onMount, tick} from "svelte";
    import {getComponentSettings, setComponentSettings} from "../../../../integration/rest";
    import type {Alignment, ConfigurableSetting} from "../../../../integration/types";
    import TogglableSetting from "../../setting/TogglableSetting.svelte";

    export let name: string;
    export let id: string;
    export let alignment: Alignment;
    export let overlayOffset = 0;

    let element: HTMLElement | undefined;
    let configurable: ConfigurableSetting | undefined;

    let bottom = false;
    let marginLeft = 0;
    let componentHeight = 0;

    const SCREEN_EDGE_MARGIN = 10;

    $: alignment.horizontalAlignment,
        alignment.horizontalOffset,
        alignment.verticalAlignment,
        alignment.verticalOffset,
        updatePosition();

    async function updatePosition() {
        await tick();

        if (!element) {
            return;
        }

        const componentElement = element.parentElement;
        if (componentElement) {
            const componentBounds = componentElement.getBoundingClientRect();
            componentHeight = componentElement.offsetHeight;
            bottom = componentBounds.top + componentBounds.height / 2 < window.innerHeight / 2;
        }

        const bounding = element.getBoundingClientRect();

        if (bounding.right > window.innerWidth - SCREEN_EDGE_MARGIN) {
            marginLeft = window.innerWidth - SCREEN_EDGE_MARGIN - bounding.right;
        } else if (bounding.left < SCREEN_EDGE_MARGIN) {
            marginLeft = SCREEN_EDGE_MARGIN - bounding.left;
        } else {
            marginLeft = 0;
        }
    }

    async function handleSettingChange() {
        if (!configurable) {
            return;
        }

        await setComponentSettings(id, configurable);
    }

    async function loadSettings() {
        const settings = await getComponentSettings(id);
        settings.value = settings.value.filter(setting => setting.name !== "Alignment");
        configurable = settings;
    }

    onMount(() => {
        const resizeObserver = new ResizeObserver(updatePosition);

        resizeObserver.observe(element!);
        if (element?.parentElement) {
            resizeObserver.observe(element.parentElement);
        }

        window.addEventListener("resize", updatePosition);
        loadSettings();

        return () => {
            resizeObserver.disconnect();
            window.removeEventListener("resize", updatePosition);
        };
    });
</script>

<div
        class="settings-wrapper"
        class:bottom
        style="--component-height: {componentHeight}px; --overlay-offset: {overlayOffset}px"
        bind:this={element}
>
    <div class="settings" style="transform: translateX({marginLeft}px)">
        {#if configurable !== undefined}
            <TogglableSetting path="hud.components.{name}.{id}" bind:setting={configurable} on:change={handleSettingChange}>
                <div class="remove-component" slot="control" let:disable let:label>
                    <button
                            title="Remove component"
                            on:click={disable}
                    >
                        <img src="img/clickgui/icon-cross.svg" alt="">
                    </button>
                    <span>{label}</span>
                </div>
            </TogglableSetting>
        {/if}
    </div>
</div>

<style lang="scss">
  .settings-wrapper {
    position: absolute;
    top: 0;
    left: 50%;
    transition: ease transform .2s;
    transform: translateY(calc(-100% - 15px - var(--overlay-offset))) translateX(-50%);

    .settings {
      background-color: var(--md-surface-container-high);
      border: 1px solid var(--md-outline-variant);
      padding: 8px 12px;
      border-radius: 22px;
      width: 220px;
      box-shadow: var(--md-elevation-2);
      max-height: 350px;
      overflow: auto;

      &::-webkit-scrollbar {
        width: 4px;
        height: 4px;
      }

      &::-webkit-scrollbar-thumb {
        border-radius: 999px;
      }

      .remove-component {
        display: flex;
        align-items: center;

        button {
          all: unset;
          align-items: center;
          min-width: 0;
          cursor: pointer;
          padding: 2px;
          border-radius: 12px;
          transition: background-color .15s ease;

          &:hover {
            background-color: color-mix(in srgb, var(--md-on-surface) 8%, transparent);
          }

          img {
            display: block;
            width: 10px;
            height: 10px;
            flex: 0 0 10px;
          }

        }

        span {
          margin-left: 8px;
          overflow: hidden;
          color: var(--md-on-surface);
          font-size: 13px;
          font-weight: 500;
          line-height: 16px;
          text-overflow: ellipsis;
          white-space: nowrap;
        }
      }
    }

    &::before,
    &::after {
      content: "";
      display: block;
      position: absolute;
      width: 0;
      height: 0;
      border-top: 8px solid transparent;
      border-bottom: 8px solid transparent;
      border-right: 8px solid var(--md-surface-container-high);
      left: 50%;
      opacity: 0;
      transition: opacity .1s ease, transform .2s ease;
      z-index: -1;
    }

    &::before {
      top: -12px;
      transform: translateX(-50%) rotate(90deg) scale(.8);
    }

    &::after {
      bottom: -12px;
      opacity: 1;
      transform: translateX(-50%) rotate(-90deg);
    }

    &.bottom {
      transform: translateY(calc(var(--component-height) + 15px + var(--overlay-offset))) translateX(-50%);

      &::before {
        opacity: 1;
        transform: translateX(-50%) rotate(90deg);
      }

      &::after {
        opacity: 0;
        transform: translateX(-50%) rotate(-90deg) scale(.8);
      }
    }

  }
</style>
