<script lang="ts">
    import {onMount} from "svelte";
    import {fade} from "svelte/transition";
    import {pop, popOut} from "../../../util/motion";
    import ConfettiBackground from "./ConfettiBackground.svelte";
    import CursorGlow from "../CursorGlow.svelte";
    import Account from "../common/header/account/Account.svelte";
    import {assetUrl} from "../../../integration/util";
    import {
        exitClient,
        getClientUpdate,
        openLink,
        openScreen,
        toggleBackgroundShaderEnabled,
        toggleBasicMode
    } from "../../../integration/rest";
    import {notification} from "../common/header/notification_store";
    import {isAnniversary} from "../../../util/utils";
    import {escapeLayer} from "../../../integration/escape";
    import {prefetchServers} from "../multiplayer/server_store";

    let now = $state(new Date());
    let sheetOpen = $state(false);

    const layer = escapeLayer(() => {
        sheetOpen = false;
    });
    $effect(() => layer.setOpen(sheetOpen));

    const pad = (value: number) => value.toString().padStart(2, "0");
    const time = $derived(`${pad(now.getHours())}:${pad(now.getMinutes())}`);

    interface DockTab {
        label: string;
        icon: string;
        action: () => void | Promise<void>;
        hover?: () => void | Promise<void>;
        stays?: boolean;
        expandedWidth: number;
    }

    const dockTabs: DockTab[] = [
        {
            label: "Singleplayer",
            expandedWidth: 176,
            icon: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6.6 8.5h10.8a4 4 0 0 1 3.9 4.9l-.6 2.8a2.3 2.3 0 0 1-4.1 1l-1.3-1.8H7.7L6.4 17.2a2.3 2.3 0 0 1-4.1-1l-.6-2.8a4 4 0 0 1 3.9-4.9Z"/><path d="M8 11.3v2.4M6.8 12.5h2.4"/><circle cx="15.4" cy="11.8" r="0.7" fill="currentColor" stroke="none"/><circle cx="17.6" cy="13.8" r="0.7" fill="currentColor" stroke="none"/></svg>`,
            action: () => openScreen("singleplayer")
        },
        {
            label: "Multiplayer",
            expandedWidth: 164,
            icon: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="8.5"/><path d="M3.8 12h16.4M12 3.5c2.6 2.4 4 5.3 4 8.5s-1.4 6.1-4 8.5c-2.6-2.4-4-5.3-4-8.5s1.4-6.1 4-8.5Z"/></svg>`,
            action: () => openScreen("multiplayer"),
            hover: prefetchServers
        },
        {
            label: "Settings",
            expandedWidth: 136,
            icon: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 7h8M16 7h4M4 12h3M11 12h9M4 17h10M18 17h2"/><circle cx="14" cy="7" r="2"/><circle cx="9" cy="12" r="2"/><circle cx="16" cy="17" r="2"/></svg>`,
            action: () => openScreen("options")
        },
        {
            label: "LiquidBounce",
            expandedWidth: 190,
            icon: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 3.5c3.7 4.2 5.8 7 5.8 9.9a5.8 5.8 0 0 1-11.6 0c0-2.9 2.1-5.7 5.8-9.9Z"/><path d="M9.4 13.4c.2 1.4 1.2 2.4 2.6 2.7"/><path d="M18.8 3.4v2.6M17.5 4.7h2.6"/></svg>`,
            action: () => {
                sheetOpen = !sheetOpen;
            },
            stays: true
        },
    ];

    const clientActions = [
        {
            title: "Click GUI",
            description: "Modules & HUD",
            icon: "img/menu/icon-clickgui.svg",
            action: () => openScreen("clickgui")
        },
        {
            title: "Proxy Manager",
            description: "Proxies",
            icon: "img/menu/icon-proxymanager.svg",
            action: () => openScreen("proxymanager")
        },
        {
            title: "Alt Manager",
            description: "Accounts",
            icon: "img/menu/icon-user.svg",
            action: () => openScreen("altmanager")
        },
        {
            title: "Basic Mode",
            description: "Simple menu",
            icon: "img/menu/icon-eye.svg",
            action: toggleBasicMode
        },
        {
            title: "Toggle Shader",
            description: "Background",
            icon: "img/menu/icon-change-background.svg",
            action: toggleBackgroundShaderEnabled
        },
        {
            title: "Exit",
            description: "Close client",
            icon: "img/menu/icon-exit.svg",
            action: exitClient,
            danger: true
        },
    ];

    const socialLinks = [
        {icon: "img/menu/icon-github.svg", label: "GitHub", target: "MAINTAINER_GITHUB"},
        {icon: "img/menu/icon-discord.svg", label: "Discord", target: "MAINTAINER_DISCORD"},
        {icon: "img/menu/icon-twitter.svg", label: "Twitter", target: "MAINTAINER_TWITTER"},
        {icon: "img/menu/icon-youtube.svg", label: "YouTube", target: "MAINTAINER_YOUTUBE"},
        {icon: "img/menu/icon-nodebb.svg", label: "Forum", target: "MAINTAINER_FORUM"},
    ];

    function runAction(action: () => void | Promise<void>) {
        sheetOpen = false;
        void action();
    }

    onMount(() => {
        const clockInterval = setInterval(() => (now = new Date()), 1000);

        const updateTimeout = setTimeout(async () => {
            try {
                const clientUpdate = await getClientUpdate();

                if (clientUpdate.update) {
                    notification.set({
                        title: `LiquidBounce ${clientUpdate.update.clientVersion} has been released!`,
                        message: `Download it from liquidbounce.net!`,
                        error: false,
                        delay: 99999999
                    });
                }
            } catch (error) {
                console.error("[Title] Failed to check for client updates", error);
            }
        }, 2000);

        return () => {
            clearInterval(clockInterval);
            clearTimeout(updateTimeout);
        };
    });
</script>

<div class="title-screen">
    <CursorGlow/>

    {#if isAnniversary()}
        <ConfettiBackground/>
    {/if}

    <div class="hero">
        <div class="clock" aria-label="Current time">{time}</div>
    </div>

    <div class="title-account">
        <Account/>
    </div>

    {#if sheetOpen}
        <button
                class="sheet-scrim"
                aria-label="Close LiquidBounce menu"
                onclick={() => (sheetOpen = false)}
                transition:fade|global={{duration: 150}}
        ></button>

        <div class="sheet-anchor" in:pop|global={{y: 24, from: 0.94, duration: 500}} out:popOut|global={{y: 18, from: 0.95, duration: 220}}>
            <div class="client-sheet">
                <div class="sheet-handle"></div>

                <div class="sheet-actions">
                    {#each clientActions as item (item.title)}
                        <button
                                class="sheet-action"
                                class:danger={item.danger}
                                onclick={() => runAction(item.action)}
                                type="button"
                        >
                            <span class="action-icon">
                                <span class="mask-icon" style={`--icon: url('${assetUrl(item.icon)}')`}></span>
                            </span>
                            <span class="action-text">
                                <span class="action-title">{item.title}</span>
                                <span class="action-desc">{item.description}</span>
                            </span>
                        </button>
                    {/each}
                </div>

                <div class="sheet-divider"></div>

                <div class="sheet-socials">
                    {#each socialLinks as social (social.label)}
                        <button
                                class="social-chip icon-only"
                                title={social.label}
                                aria-label={social.label}
                                onclick={() => runAction(() => openLink(social.target))}
                                type="button"
                        >
                            <span class="mask-icon" style={`--icon: url('${assetUrl(social.icon)}')`}></span>
                        </button>
                    {/each}
                    <button
                            class="social-chip"
                            onclick={() => runAction(() => openLink("CLIENT_WEBSITE"))}
                            type="button"
                    >
                        <span class="mask-icon" style={`--icon: url('${assetUrl("img/menu/icon-liquidbounce.net.svg")}')`}></span>
                        <span>liquidbounce.net</span>
                    </button>
                </div>
            </div>
        </div>
    {/if}

    <nav class="dock" aria-label="Main menu">
        {#each dockTabs as tab (tab.label)}
            <button
                    class="dock-item"
                    class:active={tab.stays && sheetOpen}
                    style={`--expanded-width: ${tab.expandedWidth}px`}
                    aria-label={tab.label}
                    onclick={tab.stays ? tab.action : () => runAction(tab.action)}
                    onmouseenter={tab.hover}
                    type="button"
            >
                <span class="dock-orb">
                    <span class="dock-indicator" aria-hidden="true">{@html tab.icon}</span>
                    <span class="dock-label" aria-hidden="true">{tab.label}</span>
                </span>
            </button>
        {/each}
    </nav>
</div>

<style lang="scss">
  .title-screen {
    position: relative;
    flex: 1;
    min-height: 0;
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: flex-start;
    padding-top: clamp(36px, 7vh, 96px);
    isolation: isolate;
    color: var(--text-color);
  }

  .hero {
    position: relative;
    display: flex;
    flex-direction: column;
    align-items: center;
    padding: 0 24px;
    text-align: center;
    user-select: none;
  }

  .clock {
    font-size: 250px;
    line-height: 0.88;
    font-weight: 800;
    letter-spacing: -0.045em;
    font-variant-numeric: tabular-nums;
    color: rgba(255, 255, 255, 0.86);
    text-shadow: 0 6px 34px rgba(0, 0, 0, 0.42);
  }

  .title-account {
    position: absolute;
    left: 50%;
    bottom: 176px;
    z-index: 20;
    transform: translateX(-50%);

    :global(.account .header) {
      gap: 10px;
      padding: 4px 8px;
      background-color: transparent;
      border-color: transparent;
      box-shadow: none;
      backdrop-filter: none;
      -webkit-backdrop-filter: none;
      transition: background-color 0.22s ease;

      &:hover {
        background-color: rgba(255, 255, 255, 0.08);
        border-color: transparent;
      }
    }

    :global(.account .buttons) {
      display: none;
    }

    :global(.account .username) {
      font-size: 15px;
      color: rgba(255, 255, 255, 0.9);
      text-shadow: 0 2px 10px rgba(0, 0, 0, 0.45);
    }

    :global(.account .account-type .online),
    :global(.account .account-type .offline) {
      color: rgba(255, 255, 255, 0.56);
      text-shadow: 0 2px 8px rgba(0, 0, 0, 0.4);
    }

    :global(.account .quick-switcher) {
      top: auto;
      right: auto;
      bottom: calc(100% + 10px);
      left: 50%;
      transform: translateX(-50%);
    }
  }

  .mask-icon {
    display: block;
    width: 24px;
    height: 24px;
    background-color: currentColor;
    -webkit-mask: var(--icon) center / contain no-repeat;
    mask: var(--icon) center / contain no-repeat;
  }

  .dock {
    position: absolute;
    left: 50%;
    bottom: 52px;
    transform: translateX(-50%);
    display: flex;
    align-items: center;
    gap: 26px;
    z-index: 30;
  }

  .dock-item {
    position: relative;
    display: flex;
    align-items: center;
    justify-content: center;
    height: 68px;
    padding: 0;
    border: none;
    background: none;
    color: var(--md-on-surface);
    font-family: inherit;
    cursor: pointer;
  }

  .dock-orb {
    display: flex;
    align-items: center;
    justify-content: center;
    width: 68px;
    height: 68px;
    padding: 0;
    border-radius: 999px;
    overflow: hidden;
    background-color: rgba(18, 17, 24, 0.58);
    border: 1px solid rgba(255, 255, 255, 0.16);
    box-shadow: 0 4px 16px rgba(0, 0, 0, 0.28), inset 0 1px 0 rgba(255, 255, 255, 0.12);
    transition:
            width 0.48s var(--ios-ease-out),
            background-color 0.28s ease,
            border-color 0.28s ease,
            box-shadow 0.28s ease;
  }

  .dock-item:hover,
  .dock-item:focus-visible {
    .dock-orb {
      width: var(--expanded-width);
      background-color: color-mix(in srgb, var(--md-primary) 34%, rgba(18, 17, 24, 0.72));
      border-color: rgba(255, 255, 255, 0.24);
      box-shadow: 0 8px 22px rgba(0, 0, 0, 0.32), inset 0 1px 0 rgba(255, 255, 255, 0.18);
    }

    .dock-indicator {
      width: 0;
      opacity: 0;
      transform: translateX(-16px);
    }

    .dock-label {
      max-width: 160px;
      margin-left: 0;
      opacity: 1;
      transition-delay: 0s, 0s, 0.12s;
    }
  }

  .dock-item.active {
    .dock-orb {
      background-color: color-mix(in srgb, var(--md-primary) 42%, rgba(18, 17, 24, 0.7));
      border-color: rgba(255, 255, 255, 0.28);
    }
  }

  .dock-indicator {
    display: flex;
    align-items: center;
    justify-content: center;
    width: 34px;
    height: 34px;
    flex: none;
    overflow: hidden;
    transition:
            width 0.44s var(--ios-ease-out),
            opacity 0.18s ease,
            transform 0.44s var(--ios-ease-out);

    :global(svg) {
      display: block;
      width: 28px;
      height: 28px;
    }
  }

  .dock-label {
    max-width: 0;
    margin-left: 0;
    overflow: hidden;
    white-space: nowrap;
    font-size: 22px;
    font-weight: 800;
    line-height: 1.3;
    letter-spacing: -0.04em;
    color: rgba(255, 255, 255, 0.9);
    text-shadow: 0 4px 18px rgba(0, 0, 0, 0.4);
    opacity: 0;
    transition:
            max-width 0.44s var(--ios-ease-out),
            margin-left 0.44s var(--ios-ease-out),
            opacity 0.18s ease;
  }

  .sheet-scrim {
    position: fixed;
    inset: 0;
    z-index: 24;
    border: none;
    padding: 0;
    cursor: default;
    background: linear-gradient(to top, rgba(0, 0, 0, 0.48) 0%, rgba(0, 0, 0, 0.12) 55%, transparent 100%);
  }

  .sheet-anchor {
    position: absolute;
    left: 0;
    right: 0;
    bottom: 248px;
    z-index: 35;
    display: flex;
    justify-content: center;
    padding: 0 20px;
    pointer-events: none;
  }

  .client-sheet {
    pointer-events: auto;
    width: min(640px, 100%);
    padding: 14px 20px 20px;
    border-radius: 34px;
    background-color: color-mix(in srgb, var(--md-surface-container-high) 96%, transparent);
    border: 1px solid color-mix(in srgb, var(--md-on-surface) 10%, transparent);
    box-shadow: var(--md-elevation-3);
    color: var(--text-color);
  }

  .sheet-handle {
    width: 32px;
    height: 4px;
    border-radius: 999px;
    background-color: var(--md-outline-variant);
    margin: 0 auto 14px;
  }

  .sheet-actions {
    display: grid;
    grid-template-columns: repeat(3, minmax(0, 1fr));
    gap: 6px;
  }

  .sheet-action {
    display: flex;
    align-items: center;
    gap: 11px;
    min-width: 0;
    padding: 9px 10px;
    border: none;
    border-radius: 24px;
    background: transparent;
    color: var(--md-on-surface);
    font-family: inherit;
    text-align: left;
    cursor: pointer;
    transition: background-color 0.25s ease, transform 0.376s var(--ios-ease-out);

    &:hover {
      background-color: var(--md-state-hover);
      transform: translateX(2px);

      .action-icon {
        background-color: var(--md-secondary-container);
        color: var(--md-on-secondary-container);
        transform: scale(1.06);
      }
    }

    &:active {
      transform: scale(0.97);
      transition-duration: 0.12s;
    }

    &.danger {
      color: var(--md-error);

      .action-icon {
        background-color: var(--md-error-container);
        color: var(--md-on-error-container);
      }

      &:hover .action-icon {
        background-color: color-mix(in srgb, var(--md-error) 34%, var(--surface-color));
      }
    }
  }

  .action-icon {
    display: flex;
    align-items: center;
    justify-content: center;
    flex: 0 0 40px;
    width: 40px;
    height: 40px;
    border-radius: 20px;
    background-color: var(--md-surface-container-highest);
    color: var(--md-on-surface-variant);
    transition: background-color 0.25s ease, color 0.25s ease, transform 0.376s var(--ios-ease-out);

    .mask-icon {
      width: 20px;
      height: 20px;
    }
  }

  .action-text {
    display: flex;
    flex-direction: column;
    gap: 1px;
    min-width: 0;
  }

  .action-title {
    font-size: 13px;
    font-weight: 500;
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }

  .action-desc {
    font-size: 11px;
    color: var(--md-on-surface-variant);
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }

  .sheet-divider {
    height: 1px;
    margin: 14px 4px 12px;
    background-color: color-mix(in srgb, var(--md-outline-variant) 70%, transparent);
  }

  .sheet-socials {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    justify-content: center;
    gap: 8px;
  }

  .social-chip {
    display: inline-flex;
    align-items: center;
    gap: 8px;
    height: 36px;
    padding: 0 14px;
    border: none;
    border-radius: 999px;
    background-color: var(--md-surface-container-highest);
    color: var(--md-on-surface-variant);
    font-family: inherit;
    font-size: 12px;
    font-weight: 500;
    cursor: pointer;
    transition:
            background-color 0.25s ease,
            color 0.25s ease,
            transform 0.376s var(--ios-ease-out);

    &:hover {
      background-color: var(--md-secondary-container);
      color: var(--md-on-secondary-container);
      transform: translateY(-2px);
    }

    &:active {
      transform: scale(0.94);
      transition-duration: 0.12s;
    }

    .mask-icon {
      width: 17px;
      height: 17px;
    }

    &.icon-only {
      width: 36px;
      padding: 0;
      justify-content: center;
    }
  }
</style>
