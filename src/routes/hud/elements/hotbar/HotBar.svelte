<script lang="ts">
    import Status from "./Status.svelte";
    import {listen} from "../../../../integration/ws";
    import type {PlayerData, TextComponent as TTExtComponent} from "../../../../integration/types";
    import {onMount} from "svelte";
    import {getPlayerData} from "../../../../integration/rest";
    import {fade} from "svelte/transition";
    import TextComponent from "../../../menu/common/TextComponent.svelte";
    import type {ClientPlayerDataEvent, OverlayMessageEvent} from "../../../../integration/events";

    let lastSlot = 0;
    let currentSlot = 0;
    let playerData: PlayerData | null = null;
    let maxAbsorption = 0;
    let slotsElement: HTMLElement | undefined;

    let showItemStackName = false;
    let showItemStackNameTimeout: number | null = null;
    let itemStackName: TTExtComponent | string | null = null;
    let overlayMessage: OverlayMessageEvent | null = null;
    let overlayMessageTimeout: number | null = null;

    function updatePlayerData(s: PlayerData) {
        playerData = s;
        if (playerData.absorption <= 0) {
            maxAbsorption = 0;
        }
        if (playerData.absorption > maxAbsorption) {
            maxAbsorption = playerData.absorption;
        }
        currentSlot = playerData.selectedSlot;
        if (currentSlot !== lastSlot) {
            lastSlot = currentSlot;
            if (playerData.mainHandStack.identifier !== "minecraft:air") {
                itemStackName = playerData.mainHandStack.displayName;
                if (showItemStackNameTimeout !== null) {
                    clearTimeout(showItemStackNameTimeout);
                }
                showItemStackName = true;
                showItemStackNameTimeout = setTimeout(() => {
                    showItemStackName = false;
                }, 2000);
            }
        }
    }

    listen("clientPlayerData", (event: ClientPlayerDataEvent) => {
        updatePlayerData(event.playerData);
    });

    listen("overlayMessage", (event: OverlayMessageEvent) => {
        overlayMessage = event;
        if (overlayMessageTimeout !== null) {
            clearTimeout(overlayMessageTimeout);
        }
        overlayMessageTimeout = setTimeout(() => {
            overlayMessage = null;
        }, 3000)
    });

    onMount(async () => {
        updatePlayerData(await getPlayerData());
    });
</script>

{#if playerData && playerData.gameMode !== "spectator"}
    <div class="hotbar">
        {#if overlayMessage !== null}
            <div class="overlay-message" out:fade={{duration: 150}}
                 style="max-width: {slotsElement?.offsetWidth ?? 0}px">
                <TextComponent fontSize={14} textComponent={overlayMessage.text} allowPreformatting={true} />
            </div>
        {/if}
        {#if showItemStackName && itemStackName !== null}
            <div class="item-name" out:fade={{duration: 150}}>
                <TextComponent fontSize={14} textComponent={itemStackName}/>
            </div>
        {/if}
        <div class="status">
            {#if playerData.armor > 0 || playerData.air < playerData.maxAir}
                <div class="split-row">
                    {#if playerData.armor > 0}
                        <Status
                                max={20}
                                value={playerData.armor}
                                color="var(--hotbar-armor-color)"
                                icon="shield"
                                label={Math.ceil(playerData.armor).toString()}
                                alignRight={false}
                        />
                    {:else}
                        <div></div>
                    {/if}

                    {#if playerData.air < playerData.maxAir}
                        <Status
                                max={playerData.maxAir}
                                value={playerData.air}
                                color="var(--hotbar-air-color)"
                                alignRight={true}
                        />
                    {:else}
                        <div></div>
                    {/if}
                </div>
            {/if}

            {#if playerData.gameMode !== "creative" && playerData.absorption > 0}
                <div class="split-row">
                    <Status
                            max={maxAbsorption}
                            value={playerData.absorption}
                            color="var(--hotbar-absorption-color)"
                            label={`+${Math.ceil(playerData.absorption)}`}
                            alignRight={false}
                    />
                    <div></div>
                </div>
            {/if}

            {#if playerData.gameMode !== "creative" || playerData.experienceLevel > 0}
                <div class="main-row">
                    {#if playerData.gameMode !== "creative"}
                        <Status
                                max={playerData.maxHealth}
                                value={playerData.health}
                                color="var(--hotbar-health-color)"
                                icon="heart"
                                iconColor="var(--hotbar-health-icon-color)"
                                label={Math.ceil(playerData.health).toString()}
                                alignRight={false}
                        />
                    {:else}
                        <div></div>
                    {/if}

                    <div class="xp-badge">
                        <span class="xp-level">{playerData.experienceLevel}</span>
                        <span class="xp-progress"
                              style="width: {Math.max(0, Math.min(1, playerData.experienceProgress)) * 100}%"></span>
                    </div>

                    {#if playerData.gameMode !== "creative"}
                        <Status
                                max={20}
                                value={playerData.food}
                                color="var(--hotbar-hunger-color)"
                                icon="food"
                                iconColor="var(--hotbar-hunger-icon-color)"
                                label={Math.ceil(playerData.food).toString()}
                                alignRight={true}
                        />
                    {:else}
                        <div></div>
                    {/if}
                </div>
            {/if}
        </div>

        <div class="hotbar-elements">
            <div class="slider" style="left: {currentSlot * 45}px"></div>
            <div class="slots" bind:this={slotsElement}>
                <div class="slot"></div>
                <div class="slot"></div>
                <div class="slot"></div>
                <div class="slot"></div>
                <div class="slot"></div>
                <div class="slot"></div>
                <div class="slot"></div>
                <div class="slot"></div>
                <div class="slot"></div>
            </div>
        </div>

        {#if playerData?.offHandStack.identifier !== "minecraft:air"}
            <div class="offhand-slot"></div>
        {/if}
    </div>
{/if}

<style lang="scss">

  .hotbar {
    display: flex;
    flex-direction: column;
    width: 405px;
  }

  .status {
    display: flex;
    flex-direction: column;
    gap: 5px;
    margin-bottom: 6px;
  }

  .split-row {
    display: grid;
    grid-template-columns: minmax(0, 1fr) minmax(0, 1fr);
    gap: 8px;
  }

  .main-row {
    display: grid;
    grid-template-columns: minmax(0, 1fr) auto minmax(0, 1fr);
    align-items: center;
    gap: 8px;
  }

  .xp-badge {
    position: relative;
    display: grid;
    place-items: center;
    min-width: 34px;
    height: 28px;
    padding: 0 8px;
    overflow: hidden;
    border-radius: 10px;
    background-color: var(--hotbar-status-background-color);
    box-shadow: inset 0 0 0 1px color-mix(in srgb, var(--md-outline) 22%, transparent);
  }

  .xp-level {
    color: var(--hotbar-text-color);
    font-size: 13px;
    font-weight: 600;
    font-variant-numeric: tabular-nums;
    line-height: 1;
  }

  .xp-progress {
    position: absolute;
    bottom: 0;
    left: 0;
    height: 2px;
    background-color: var(--hotbar-experience-color);
  }

  .hotbar-elements {
    position: relative;
    width: 405px;
    height: 45px;
    overflow: hidden;
    border-radius: 12px;
    background-color: var(--hotbar-slot-background-color);
    box-shadow: inset 0 0 0 1px color-mix(in srgb, var(--md-outline) 22%, transparent);

    .slider {
      position: absolute;
      top: 0;
      z-index: 1;
      width: 45px;
      height: 45px;
      border: 2px solid var(--hotbar-slot-border-color);
      border-radius: 10px;
      background-color: color-mix(in srgb, var(--md-primary) 16%, transparent);
      box-shadow: inset 0 0 0 1px color-mix(in srgb, var(--md-on-surface) 10%, transparent);
      transition: left 120ms ease-out;
    }

    .slots {
      display: flex;
      height: 100%;
    }

    .slot {
      position: relative;
      flex: 0 0 45px;
      width: 45px;
      height: 45px;

      & + .slot::before {
        position: absolute;
        top: 8px;
        bottom: 8px;
        left: 0;
        width: 1px;
        content: "";
        background-color: color-mix(in srgb, var(--md-outline) 18%, transparent);
      }
    }
  }

  .offhand-slot {
    position: absolute;
    bottom: 0;
    left: -65px;
    width: 45px;
    height: 45px;
    border-radius: 12px;
    background-color: var(--hotbar-slot-background-color);
    box-shadow: inset 0 0 0 1px color-mix(in srgb, var(--md-outline) 22%, transparent);
  }

  .item-name {
    width: max-content;
    max-width: 100%;
    margin: 0 auto 8px;
    padding: 5px 10px;
    overflow: hidden;
    border-radius: 10px;
    background-color: var(--hotbar-item-name-background-color);
    box-shadow: inset 0 0 0 1px color-mix(in srgb, var(--md-outline) 22%, transparent);
    color: var(--hotbar-text-color);
    font-size: 14px;
    font-weight: 500;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  .overlay-message {
    margin-bottom: 8px;
    overflow: hidden;
    color: var(--hotbar-text-color);
    text-align: center;
  }
</style>
