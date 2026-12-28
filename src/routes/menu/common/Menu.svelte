<script lang="ts">
    import Header from "./header/Header.svelte";
    import {fly} from "svelte/transition";
    import {location} from "svelte-spa-router";

    $: isTitle = $location === "/title";
    $: isMultiplayer = $location === "/multiplayer";
    $: isSingleplayer = $location === "/singleplayer";
    $: hidesHeader = isTitle || isMultiplayer || isSingleplayer;
</script>

<div class="menu" class:title-route={isTitle} class:multiplayer-route={isMultiplayer}
     class:singleplayer-route={isSingleplayer}>
    {#if !hidesHeader}
        <div in:fly|global={{duration: 180, y: -20}}>
            <Header/>
        </div>
    {/if}

    <div class="menu-wrapper">
        <slot/>
    </div>
</div>

<style lang="scss">
  .menu {
    padding: 42px 50px 50px;
    display: flex;
    flex-direction: column;
    // Not sized in vh, which not every browser scales with zoom
    position: fixed;
    inset: 0;

    &.title-route {
      padding: 0;
    }

    &.multiplayer-route,
    &.singleplayer-route {
      padding: 0;
      zoom: 1;
    }
  }

  .menu-wrapper {
    flex: 1;
    display: flex;
    flex-direction: column;
    min-height: 0;
    will-change: transform;
  }

  @media screen and (max-width: 1366px) {
    .menu {
      zoom: 0.8;
    }
  }

  @media screen and (max-width: 1200px) {
    .menu {
      zoom: 0.5;
    }
  }

  @media screen and (max-height: 1100px) {
    .menu {
      zoom: 0.8;
    }
  }

  @media screen and (max-height: 700px) {
    .menu {
      zoom: 0.5;
    }
  }

  @media screen and (max-height: 540px) {
    .menu {
      zoom: 0.4;
    }
  }
</style>
