<script lang="ts">
    import {createEventDispatcher} from "svelte";

    export let value: boolean;
    export let name: string;
    export let disabled = false;

    const dispatch = createEventDispatcher();
</script>

<label class="switch-container" class:disabled>
    <span class="switch">
        <input type="checkbox" bind:checked={value} {disabled} on:change={() => dispatch("change")}/>
        <span class="slider"></span>
    </span>

    <span class="name">{name}</span>
</label>

<style lang="scss">

  .switch-container {
    display: flex;
    align-items: center;
    gap: 12px;
    min-height: 26px;
    cursor: pointer;
  }

  .name {
    flex: 1;
    min-width: 0;
    font-weight: 500;
    color: var(--md-on-surface);
    font-size: 13px;
    line-height: 1.35;
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }

  .slider {
    position: absolute;
    inset: 0;
    box-sizing: border-box;
    border: 2px solid var(--md-outline);
    border-radius: 999px;
    background-color: var(--clickgui-switch-track-color);
    transition: background-color 0.18s ease, border-color 0.18s ease;

    &::before {
      position: absolute;
      top: 50%;
      left: 4px;
      width: 14px;
      height: 14px;
      content: "";
      border-radius: 50%;
      background-color: var(--clickgui-switch-thumb-color);
      transform: translateY(-50%);
      transition: left 0.18s cubic-bezier(0.2, 0, 0, 1),
        width 0.18s cubic-bezier(0.2, 0, 0, 1),
        height 0.18s cubic-bezier(0.2, 0, 0, 1),
        background-color 0.18s ease,
        box-shadow 0.18s ease;
    }
  }

  .switch {
    position: relative;
    flex: none;
    width: 44px;
    height: 26px;

    input {
      position: absolute;
      width: 0;
      height: 0;
      opacity: 0;
    }

    input:checked + .slider {
      border-color: var(--clickgui-switch-track-active-color);
      background-color: var(--clickgui-switch-track-active-color);
    }

    input:checked + .slider::before {
      left: 17px;
      width: 20px;
      height: 20px;
      background-color: var(--clickgui-switch-thumb-active-color);
    }

    input:focus-visible + .slider {
      outline: 2px solid var(--md-primary);
      outline-offset: 2px;
    }
  }

  .switch-container:hover .slider::before {
    box-shadow: 0 0 0 6px color-mix(in srgb, var(--md-on-surface) 9%, transparent);
  }

  .switch-container:hover input:checked + .slider::before {
    box-shadow: 0 0 0 6px color-mix(in srgb, var(--md-primary) 16%, transparent);
  }

  .switch-container.disabled {
    cursor: default;
    opacity: 0.55;

    .slider::before {
      box-shadow: none;
    }
  }
</style>
