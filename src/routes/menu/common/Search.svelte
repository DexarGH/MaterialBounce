<script lang="ts">
    import {createEventDispatcher} from "svelte";
    import {escapeLayer} from "../../../integration/escape";

    let value = "";

    const dispatch = createEventDispatcher<{
        search: { query: string }
    }>();

    const layer = escapeLayer(() => {
        value = "";
        dispatch("search", {query: value});
    });
    $: layer.setOpen(value !== "");
</script>

<input class="search" type="text" placeholder="Search..." bind:value={value}
       on:input={() => dispatch("search", {query: value})} spellcheck="false">

<style lang="scss">

  .search {
    background-color: var(--md-surface-container-high);
    border: 1px solid var(--md-outline-variant);
    color: var(--md-on-surface);
    font-family: inherit;
    font-size: 16px;
    font-weight: 500;
    border-radius: 34px;
    background-image: url("/img/menu/icon-search.svg");
    background-repeat: no-repeat;
    background-position: 20px center;
    background-size: 22px;
    padding: 16px 24px 16px 56px;
    flex: 1;
    min-width: 0;
    outline: none;
    transition: background-color .18s ease, border-color .18s ease, box-shadow .18s ease;

    &::placeholder {
      color: var(--md-on-surface-variant);
      opacity: .8;
    }

    &:hover {
      background-color: var(--md-surface-container-highest);
    }

    &:focus {
      background-color: var(--md-surface-container-highest);
      border-color: var(--md-primary);
      box-shadow: 0 0 0 1px var(--md-primary);
    }
  }
</style>