<script lang="ts">
    import {fade} from "svelte/transition";
    import {pop, popOut} from "../../../../util/motion";
    import {createEventDispatcher} from "svelte";
    import {portal} from "../../../../integration/util";
    import {escapeLayer} from "../../../../integration/escape";

    export let title: string;
    export let visible: boolean;

    const dispatch = createEventDispatcher();

    function handleClick() {
        dispatch("close");
        visible = false;
    }

    const layer = escapeLayer(handleClick);
    $: layer.setOpen(visible);
</script>

{#if visible}
    <div class="modal-wrapper" transition:fade|global={{duration: 200}} use:portal>
        <div class="modal" in:pop|global={{y: -14, from: 0.92, duration: 520}} out:popOut|global={{y: -8, from: 0.96, duration: 180}}>
            <button class="button-modal-close" on:click={handleClick}>
                <img src="img/menu/icon-close.svg" alt="close">
            </button>

            <div class="title">{title}</div>

            <div class="content">
                <slot />
            </div>
        </div>
    </div>
{/if}

<style lang="scss">

  .modal-wrapper {
    position: fixed;
    top: 0;
    left: 0;
    width: 100vw;
    height: 100vh;
    background-color: color-mix(in srgb, var(--md-scrim) 58%, transparent);
    z-index: 999;
  }

  .modal {
    background-color: var(--md-surface-container-high);
    min-width: 520px;
    max-width: min(760px, calc(100vw - 48px));
    max-height: calc(100vh - 48px);
    overflow: auto;
    position: fixed;
    left: 50%;
    top: 50%;
    transform: translate(-50%, -50%);
    padding: 32px;
    display: flex;
    flex-direction: column;
    border-radius: 34px;
    border: 1px solid var(--md-outline-variant);
    box-shadow: 0 8px 32px rgba(0, 0, 0, .45);
  }

  .title {
    color: var(--md-on-surface);
    font-size: 24px;
    font-weight: 600;
    letter-spacing: .01em;
    position: relative;
    width: max-content;
    align-self: flex-start;
    margin-bottom: 40px;

    &::after {
      content: "";
      position: absolute;
      display: block;
      height: 4px;
      width: 100%;
      background-color: var(--md-primary);
      bottom: -12px;
      left: 0;
      border-radius: 999px;
    }
  }

  .content {
    display: flex;
    flex-direction: column;
    row-gap: 24px;
  }

  .button-modal-close {
    height: 40px;
    width: 40px;
    display: flex;
    align-items: center;
    justify-content: center;
    background-color: var(--md-surface-container-highest);
    border: none;
    border-radius: 50%;
    cursor: pointer;
    top: 20px;
    right: 20px;
    position: fixed;
    transition: background-color .25s ease, transform .376s var(--ios-bouncy);

    img {
      width: 18px;
      height: 18px;
    }

    &:hover {
      background-color: color-mix(in srgb, var(--md-on-surface) 12%, var(--md-surface-container-highest));
      transform: rotate(90deg) scale(1.05);
    }

    &:active {
      transform: scale(.9);
      transition-duration: .12s;
    }
  }

  @media screen and (max-width: 1366px) {
    .modal {
      zoom: 0.8;
    }
  }

  @media screen and (max-width: 1200px) {
    .modal {
      zoom: 0.5;
    }
  }

  @media screen and (max-height: 1100px) {
    .modal {
      zoom: 0.8;
    }
  }

  @media screen and (max-height: 700px) {
    .modal {
      zoom: 0.5;
    }
  }

  @media screen and (max-height: 540px) {
    .modal {
      zoom: 0.4;
    }
  }
</style>
