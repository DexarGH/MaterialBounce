<script lang="ts">
    export let icon: string;
    export let title: string;
    export let type = "text";
    export let value = "";
    export let maxLength: number | null = null;
    export let pattern: string | null = null;
</script>

<div class="icon-text-input">
    <div class="icon">
        <img src="img/menu/icon-{icon}.svg" alt={icon}>
    </div>
    {#if type === "text"}
        <input {pattern} maxlength={maxLength} class="input" spellcheck="false" type="text" placeholder={title} bind:value={value} autocomplete="off">
    {:else if type === "password"}
        <input {pattern} maxlength={maxLength} class="input" type="password" placeholder={title} bind:value={value} autocomplete="off">
    {/if}
    <div class="button-container">
        <slot />
    </div>
</div>

<style lang="scss">

  .icon-text-input {
    display: grid;
    grid-template-columns: max-content 1fr max-content;
    align-items: stretch;
    background-color: var(--md-surface-container-high);
    border: 1px solid var(--md-outline-variant);
    border-radius: 26px;
    overflow: hidden;
    transition: border-color .18s ease, box-shadow .18s ease, background-color .18s ease;

    &:focus-within {
      border-color: var(--md-primary);
      box-shadow: 0 0 0 1px var(--md-primary);
      background-color: var(--md-surface-container-highest);
    }
  }

  .icon {
    height: 56px;
    width: 56px;
    background-color: transparent;
    display: flex;
    align-items: center;
    justify-content: center;

    img {
      width: 24px;
      height: 24px;
    }
  }

  .input {
    color: var(--md-on-surface);
    font-family: inherit;
    font-size: 16px;
    background-color: transparent;
    border: none;
    padding: 0 20px 0 4px;
    width: 100%;
    outline: none;

    &::placeholder {
      color: var(--md-on-surface-variant);
      opacity: .8;
    }

    &:invalid {
      box-shadow: inset 0 -2px 0 var(--md-error);
    }
  }

  .button-container {
    display: flex;
    align-items: center;
    column-gap: 8px;
    padding-right: 8px;
  }
</style>
