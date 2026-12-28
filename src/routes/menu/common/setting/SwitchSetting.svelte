<script lang="ts">
    import {createEventDispatcher} from "svelte";

    export let value: boolean;
    export let title: string;

    const dispatch = createEventDispatcher();
</script>

<label class="switch-setting">
    <span class="switch">
        <input type="checkbox" bind:checked={value} on:change={() => dispatch("change")}/>
        <span class="slider"></span>
    </span>

    <span class="title">{title}</span>
</label>

<style lang="scss">

  .switch-setting {
    display: flex;
    align-items: center;
    cursor: pointer;
  }

  .title {
    color: var(--md-on-surface);
    font-size: 16px;
    margin-left: 12px;
    font-weight: 500;
  }

  .slider {
    position: absolute;
    inset: 0;
    background-color: var(--md-surface-container-highest);
    border: 2px solid var(--md-outline);
    box-sizing: border-box;
    transition: background-color .3s var(--ios-ease), border-color .3s var(--ios-ease), box-shadow .3s ease;
    border-radius: 999px;

    &::before {
      position: absolute;
      content: "";
      height: 16px;
      width: 16px;
      top: 3px;
      left: 3px;
      background-color: var(--md-outline);
      transition: transform .376s var(--ios-spring), width .3s var(--ios-ease), height .3s var(--ios-ease), top .3s var(--ios-ease), left .3s var(--ios-ease), background-color .25s ease;
      border-radius: 50%;
    }
  }

  .switch {
    position: relative;
    display: flex;
    width: 44px;
    height: 26px;
    flex-shrink: 0;
    align-items: center;
    margin: 0;

    input {
      position: absolute;
      inset: 0;
      opacity: 0;
      margin: 0;
      cursor: pointer;

      &:focus-visible + .slider {
        outline: 2px solid var(--md-primary);
        outline-offset: 2px;
      }
    }

    input:checked + .slider {
      background-color: var(--md-primary);
      border-color: var(--md-primary);
    }

    input:checked + .slider::before {
      transform: translateX(16px);
      width: 24px;
      height: 24px;
      top: -1px;
      left: -1px;
      background-color: var(--md-on-primary);
    }
  }
</style>
