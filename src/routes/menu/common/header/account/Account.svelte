<script lang="ts">
    import ToolTip from "../../ToolTip.svelte";
    import {
        directLoginToCrackedAccount,
        getAccounts,
        getSession,
        loginToAccount,
        openScreen,
        randomUsername
    } from "../../../../../integration/rest";
    import {onMount} from "svelte";
    import {listen} from "../../../../../integration/ws";
    import {location} from "svelte-spa-router";
    import {fade, fly, slide} from "svelte/transition";
    import {pop, popOut} from "../../../../../util/motion";
    import type {Account} from "../../../../../integration/types";
    import Avatar from "./Avatar.svelte";
    import {notification} from "../notification_store";
    import RippleLoader from "../../RippleLoader.svelte";
    import {isLoggingIn} from "../../../altmanager/altmanager_store";
    import {isAnniversary} from "../../../../../util/utils";
    import {escapeLayer} from "../../../../../integration/escape";

    let username = "";
    let service = "";
    let avatar = "";
    let online = true;

    let expanded = false;
    let accountElement: HTMLElement;
    let headerElement: HTMLElement;

    let searchQuery = "";
    let accounts: Account[] = [];

    $: renderedAccounts = accounts.filter(a => a.username.toLowerCase().includes(searchQuery.toLowerCase()) || searchQuery === "");

    $: inAccountManager = $location === "/altmanager";
    $: inTitle = $location === "/title";

    async function refreshSession() {
        const session = await getSession();
        username = session.username;
        service = session.service;
        avatar = session.avatar;
        online = session.online;
    }

    async function refreshAccounts() {
        accounts = await getAccounts();
    }

    onMount(async () => {
        await refreshSession();
        await refreshAccounts();
    });

    listen("session", async () => {
        await refreshSession();
    });

    listen("accountManagerRemoval", async () => {
        await refreshAccounts();
    });

    listen("accountManagerAddition", async () => {
        await refreshAccounts();
    });

    function handleWindowClick(e: MouseEvent) {
        if (!accountElement.contains(e.target as Node)) {
            expanded = false;
            searchQuery = "";
        }
    }

    function handleSelectClick(e: MouseEvent) {
        if (!expanded) {
            // Prevent icon buttons from opening quick switcher
            expanded = !(e.target as HTMLElement).classList.contains("icon");
        } else {
            expanded = !headerElement.contains(e.target as Node);
        }

        if (!expanded) {
            searchQuery = "";
        }
    }

    const layer = escapeLayer(() => {
        expanded = false;
        searchQuery = "";
    });
    $: layer.setOpen(expanded);

    async function login(account: Account) {
        notification.set({
            title: "AltManager",
            message: "Logging in...",
            error: false
        });

        await loginToAccount(account.id);
    }

    async function loginWithRandomUsername() {
        const username = await randomUsername();
        await directLoginToCrackedAccount(username, false);
    }
</script>

<svelte:window on:click={handleWindowClick}/>

<!-- svelte-ignore a11y-click-events-have-key-events -->
<!-- svelte-ignore a11y-no-static-element-interactions -->
<div class="account" class:expanded bind:this={accountElement} on:click={handleSelectClick}>
    <div class="header" bind:this={headerElement}>
        {#if $isLoggingIn}
            <div class="avatar-wrapper" transition:fade={{ duration: 140 }}>
                <RippleLoader size={38} />
            </div>
        {:else}
            <div class="avatar-wrapper">
                <object data={avatar} type="image/png" class="avatar" aria-label="avatar" in:fade={{ duration: 140 }}>
                    <img src="img/steve.png" alt=avatar class="avatar">
                </object>

                {#if isAnniversary() && inTitle}
                    <img in:pop={{duration: 420, y: -12, from: 0.8}} out:popOut={{duration: 160, y: -8}} class="party-hat" src="img/anniversary/party-hat.svg" alt="party-hat">
                {/if}
            </div>
        {/if}

        <div class="user-info">
            <div class="username">{username}</div>
            <div class="account-type">
                {#if online}
                    <span class="online">{service}</span>
                {:else}
                    <span class="offline">{service}</span>
                {/if}
            </div>
        </div>

        <div class="buttons">
            <button class="icon-button icon" type="button" on:click={loginWithRandomUsername}>
                <ToolTip text="Random username"/>

                <img class="icon" src="img/menu/account/icon-random.svg" alt="random username">
            </button>
            <button class="icon-button icon" disabled={inAccountManager} type="button"
                    on:click={() => openScreen("altmanager")}>
                <ToolTip text="Change account"/>

                <img class="icon" src="img/menu/icon-pen.svg" alt="change account">
            </button>
        </div>
    </div>

    {#if expanded}
        <div class="quick-switcher" in:pop|global={{y: -8, from: 0.96, duration: 420}} out:popOut|global={{y: -6, from: 0.97, duration: 160}}>
            <!-- svelte-ignore a11y_autofocus -->
            <input type="text" autofocus class="account-search" placeholder="Search accounts..." bind:value={searchQuery}>

            {#if accounts.length > 0}
                {#if renderedAccounts.length > 0}
                    <div class="account-list">
                        {#each renderedAccounts as a}
                            <div on:click={() => login(a)} class="account-item"
                                 transition:slide|global={{ duration: 140 }}
                                 class:active={a.username === username}>
                                <Avatar url={a.avatar}/>
                                <div class="username">{a.username}</div>
                                <div class="type">{a.type}</div>
                            </div>
                        {/each}
                    </div>
                {:else}
                    <div class="placeholder">No results</div>
                {/if}
            {:else}
                <div class="placeholder">Account list is empty</div>
            {/if}
        </div>
    {/if}
</div>

<style lang="scss">

  .account {
    position: relative;
    width: auto;
  }

  .header {
    display: flex;
    align-items: center;
    gap: 10px;
    padding: 5px 12px 5px 5px;
    border-radius: 999px;
    background-color: color-mix(in srgb, var(--md-surface-container) 82%, transparent);
    border: 1px solid color-mix(in srgb, var(--md-on-surface) 9%, transparent);
    cursor: pointer;
    white-space: nowrap;
    transition: background-color 0.18s ease, border-color 0.18s ease;

    &:hover {
      background-color: color-mix(in srgb, var(--md-surface-container-high) 90%, transparent);
    }

    .avatar-wrapper {
      position: relative;
      flex: 0 0 38px;
      width: 38px;
      height: 38px;

      .avatar {
        display: block;
        height: 100%;
        width: 100%;
        border-radius: 50%;
        object-fit: cover;
        pointer-events: none;
      }

      .party-hat {
        position: absolute;
        width: 68px;
        height: 68px;
        top: -36px;
        right: -16px;
        transform: rotate(16deg);
        pointer-events: none;
      }
    }

    .user-info {
      display: flex;
      flex-direction: column;
      gap: 1px;
      min-width: 0;
    }

    .username {
      font-weight: 500;
      color: var(--md-on-surface);
      font-size: 14px;
      line-height: 1.2;
      max-width: 170px;
      overflow: hidden;
      text-overflow: ellipsis;
    }

    .account-type {
      font-weight: 500;
      font-size: 11px;
      line-height: 1.2;
      text-transform: capitalize;
      overflow: hidden;
      text-overflow: ellipsis;

      .online {
        color: var(--success-color);
      }

      .offline {
        color: var(--md-on-surface-variant);
      }
    }

    .buttons {
      display: flex;
      align-items: center;
      gap: 2px;
      margin-left: 2px;
    }

    .icon-button {
      position: relative;
      display: flex;
      align-items: center;
      justify-content: center;
      width: 30px;
      height: 30px;
      padding: 0;
      border: none;
      border-radius: 50%;
      background-color: transparent;
      cursor: pointer;
      transition: background-color 0.15s ease, opacity 0.2s ease;

      &:hover {
        background-color: var(--md-state-hover);
      }

      &:disabled {
        pointer-events: none;
        opacity: 0.4;
      }

      .icon {
        display: block;
        width: 15px;
        height: 15px;
        opacity: 0.85;
      }
    }
  }

  .quick-switcher {
    position: absolute;
    top: calc(100% + 8px);
    right: 0;
    z-index: 1000;
    width: 340px;
    max-width: calc(100vw - 32px);
    padding: 10px;
    border-radius: 28px;
    background-color: var(--md-surface-container-high);
    border: 1px solid color-mix(in srgb, var(--md-on-surface) 8%, transparent);
    box-shadow: var(--md-elevation-3);

    .placeholder {
      font-weight: 500;
      font-size: 13px;
      color: var(--md-on-surface-variant);
      padding: 16px 10px;
      text-align: center;
    }

    .account-search {
      width: 100%;
      padding: 10px 12px 10px 38px;
      border: 1px solid transparent;
      border-radius: 20px;
      background-color: var(--md-surface-container-highest);
      color: var(--md-on-surface);
      font-family: inherit;
      font-size: 13px;
      outline: none;
      background-image: url("img/menu/icon-search.svg");
      background-repeat: no-repeat;
      background-position: 13px center;
      background-size: 15px 15px;
      transition: border-color 0.15s ease, background-color 0.15s ease;

      &::placeholder {
        color: var(--md-on-surface-variant);
      }

      &:focus {
        border-color: var(--md-primary);
      }
    }

    .account-list {
      display: flex;
      flex-direction: column;
      gap: 2px;
      max-height: 320px;
      margin-top: 8px;
      overflow: auto;
    }

    .account-item {
      display: flex;
      align-items: center;
      gap: 10px;
      padding: 8px 10px;
      border-radius: 20px;
      color: var(--md-on-surface-variant);
      font-size: 13px;
      cursor: pointer;
      transition: background-color 0.15s ease;

      .username {
        min-width: 0;
        font-weight: 500;
        color: var(--md-on-surface);
        overflow: hidden;
        text-overflow: ellipsis;
        white-space: nowrap;
        transition: color 0.15s ease;
      }

      .type {
        flex: none;
        margin-left: auto;
        padding: 3px 8px;
        border-radius: 999px;
        background-color: color-mix(in srgb, var(--md-on-surface) 8%, transparent);
        color: var(--md-on-surface-variant);
        font-size: 11px;
        font-weight: 500;
      }

      &:hover {
        background-color: var(--md-state-hover);
      }

      &.active {
        background-color: var(--md-secondary-container);

        .username {
          color: var(--md-on-secondary-container);
        }

        .type {
          background-color: transparent;
          color: var(--md-on-secondary-container);
        }
      }
    }
  }
</style>
