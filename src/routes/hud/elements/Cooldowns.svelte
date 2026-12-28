<script lang="ts">
    import {onMount} from "svelte";
    import {getPlayerData, getPlayerInventory, itemTextureUrl} from "../../../integration/rest";
    import {listen} from "../../../integration/ws";
    import type {
        ClientPlayerDataEvent,
        ClientPlayerInventoryEvent,
        MouseButtonEvent
    } from "../../../integration/events";
    import type {ItemStack, TextComponent} from "../../../integration/types";
    import {normalizeMinecraftId, stripFormatting} from "./vanilla";

    const TICK_LENGTH_MS = 50;
    const EVALUATION_DELAY_MS = 60;
    const REFRESH_INTERVAL_MS = 100;

    interface CooldownInfo {
        ticks: number;
        fallbackName: string;
    }

    const TRACKED_COOLDOWNS: Record<string, CooldownInfo> = {
        "minecraft:wind_charge": {ticks: 10, fallbackName: "Wind Charge"},
        "minecraft:ender_pearl": {ticks: 20, fallbackName: "Ender Pearl"},
        "minecraft:chorus_fruit": {ticks: 20, fallbackName: "Chorus Fruit"},
        "minecraft:goat_horn": {ticks: 140, fallbackName: "Goat Horn"},
        "minecraft:shield": {ticks: 100, fallbackName: "Shield"}
    };

    const CONSUMED_ITEMS = new Set([
        "minecraft:wind_charge",
        "minecraft:ender_pearl",
        "minecraft:chorus_fruit"
    ]);

    interface ActiveCooldown {
        identifier: string;
        name: string;
        endsAt: number;
    }

    let cooldowns: ActiveCooldown[] = [];
    let now = Date.now();

    let mainInventory: ItemStack[] = [];
    let offHandStack: ItemStack | null = null;
    let mainHandStack: ItemStack | null = null;
    let itemCounts = new Map<string, number>();
    let itemNames = new Map<string, string>();
    let inventoryReady = false;
    let evaluationTimer: number | undefined;
    let refreshTimer: number | undefined;

    function stackId(stack: ItemStack | null | undefined): string | null {
        if (!stack || stack.count <= 0) {
            return null;
        }

        const id = normalizeMinecraftId(stack.identifier);
        if (!id || id === "minecraft:air") {
            return null;
        }

        return id;
    }

    function flattenComponent(component: TextComponent | string | undefined): string {
        if (!component) {
            return "";
        }

        if (typeof component === "string") {
            return stripFormatting(component);
        }

        const own = stripFormatting(component.text ?? "");
        const extra = (component.extra ?? []).map(flattenComponent).join("");
        return own + extra;
    }

    function displayNameOf(stack: ItemStack): string {
        return flattenComponent(stack.displayName).trim();
    }

    function collectCounts(stacks: (ItemStack | null | undefined)[]): Map<string, number> {
        const counts = new Map<string, number>();

        for (const stack of stacks) {
            const id = stackId(stack);
            if (!id || !stack) {
                continue;
            }

            counts.set(id, (counts.get(id) ?? 0) + stack.count);

            if (TRACKED_COOLDOWNS[id]) {
                const name = displayNameOf(stack);
                if (name) {
                    itemNames.set(id, name);
                }
            }
        }

        return counts;
    }

    function allStacks(): (ItemStack | null | undefined)[] {
        return [...mainInventory, offHandStack];
    }

    function evaluateCounts() {
        const previous = itemCounts;
        const next = collectCounts(allStacks());
        itemCounts = next;

        if (!inventoryReady) {
            return;
        }

        for (const identifier of CONSUMED_ITEMS) {
            const before = previous.get(identifier) ?? 0;
            const after = next.get(identifier) ?? 0;
            if (after < before) {
                startCooldown(identifier);
            }
        }
    }

    function scheduleEvaluation() {
        if (evaluationTimer !== undefined) {
            return;
        }

        evaluationTimer = window.setTimeout(() => {
            evaluationTimer = undefined;
            evaluateCounts();
        }, EVALUATION_DELAY_MS);
    }

    function startCooldown(identifier: string) {
        const info = TRACKED_COOLDOWNS[identifier];
        if (!info) {
            return;
        }

        const startedAt = Date.now();
        const entry: ActiveCooldown = {
            identifier,
            name: itemNames.get(identifier) ?? info.fallbackName,
            endsAt: startedAt + info.ticks * TICK_LENGTH_MS
        };

        cooldowns = [entry, ...cooldowns.filter(cooldown => cooldown.identifier !== identifier)];
        now = startedAt;
    }

    function pruneCooldowns() {
        if (cooldowns.length === 0) {
            return;
        }

        now = Date.now();

        const active = cooldowns.filter(cooldown => cooldown.endsAt > now);
        if (active.length !== cooldowns.length) {
            cooldowns = active;
        }
    }

    function formatCooldown(remainingMs: number): string {
        const clamped = Math.max(0, remainingMs);
        const totalSeconds = Math.ceil(clamped / 1000);

        if (totalSeconds >= 10) {
            return `${totalSeconds}s`;
        }

        return `${(clamped / 1000).toFixed(1)}s`;
    }

    listen("clientPlayerInventory", (event: ClientPlayerInventoryEvent) => {
        mainInventory = event.inventory.main ?? [];
        scheduleEvaluation();
    });

    listen("clientPlayerData", (event: ClientPlayerDataEvent) => {
        const nextOffHand = event.playerData.offHandStack ?? null;
        const offHandChanged = stackId(nextOffHand) !== stackId(offHandStack)
            || (nextOffHand?.count ?? 0) !== (offHandStack?.count ?? 0);

        mainHandStack = event.playerData.mainHandStack ?? null;
        offHandStack = nextOffHand;

        if (offHandChanged) {
            scheduleEvaluation();
        }
    });

    listen("mouseButton", (event: MouseButtonEvent) => {
        if (event.key !== "key.mouse.right" || event.action !== 1 || event.screen) {
            return;
        }

        const mainId = stackId(mainHandStack);
        if (mainId === "minecraft:goat_horn") {
            startCooldown(mainId);
            return;
        }

        if (!mainId && stackId(offHandStack) === "minecraft:goat_horn") {
            startCooldown("minecraft:goat_horn");
        }
    });

    async function initialize() {
        try {
            const [inventory, playerData] = await Promise.all([
                getPlayerInventory(),
                getPlayerData()
            ]);

            mainInventory = inventory.main ?? [];
            offHandStack = playerData.offHandStack ?? null;
            mainHandStack = playerData.mainHandStack ?? null;
            itemCounts = collectCounts(allStacks());
        } catch {
        } finally {
            inventoryReady = true;
        }
    }

    onMount(() => {
        void initialize();
        refreshTimer = window.setInterval(pruneCooldowns, REFRESH_INTERVAL_MS);
        pruneCooldowns();

        return () => {
            if (refreshTimer !== undefined) {
                clearInterval(refreshTimer);
            }
            if (evaluationTimer !== undefined) {
                clearTimeout(evaluationTimer);
            }
        };
    });
</script>

{#if cooldowns.length > 0}
    <div class="cooldowns">
        <div class="header">
            <span class="title">Cooldowns</span>
        </div>
        <div class="card">
            {#each cooldowns as cooldown (cooldown.identifier)}
                <div class="row">
                    <img class="icon" src={itemTextureUrl(cooldown.identifier)} alt={cooldown.name}
                         draggable="false"/>
                    <span class="name">{cooldown.name}</span>
                    <span class="timer">{formatCooldown(cooldown.endsAt - now)}</span>
                </div>
            {/each}
        </div>
    </div>
{/if}

<style lang="scss">
  .cooldowns {
    display: inline-flex;
    flex-direction: column;
    align-items: center;
    gap: 5px;
    width: max-content;
    max-width: 230px;
    font-family: inherit;
    font-size: 13px;
    line-height: 1.25;
  }

  .header {
    padding: 4px 12px;
    border: 1px solid color-mix(in srgb, var(--md-primary) 24%, transparent);
    border-radius: 999px;
    background-color: var(--md-secondary-container);
    box-shadow: var(--md-elevation-1);
    color: var(--md-on-secondary-container);
    font-size: 12px;
    font-weight: 600;
    letter-spacing: 0.15px;
    line-height: 1.2;
    white-space: nowrap;
  }

  .card {
    display: flex;
    flex-direction: column;
    gap: 1px;
    min-width: 160px;
    max-width: 100%;
    padding: 4px;
    border: 1px solid color-mix(in srgb, var(--md-outline) 22%, transparent);
    border-radius: 12px;
    background-color: color-mix(in srgb, var(--md-surface-container-high) 86%, transparent);
    box-shadow: var(--md-elevation-2);
  }

  .row {
    display: flex;
    align-items: center;
    gap: 7px;
    min-width: 0;
    padding: 4px 7px;
    border-radius: 8px;
  }

  .icon {
    width: 16px;
    height: 16px;
    flex: 0 0 16px;
    image-rendering: pixelated;
    image-rendering: -moz-crisp-edges;
    image-rendering: crisp-edges;
  }

  .name {
    flex: 0 1 auto;
    min-width: 0;
    overflow: hidden;
    color: var(--md-on-surface);
    font-weight: 500;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  .timer {
    flex: 0 0 auto;
    min-width: 36px;
    margin-left: auto;
    padding: 2px 6px;
    border-radius: 6px;
    background-color: color-mix(in srgb, var(--md-surface-container-highest) 92%, transparent);
    color: var(--md-on-surface-variant);
    font-size: 11px;
    font-variant-numeric: tabular-nums;
    font-weight: 600;
    letter-spacing: 0.1px;
    line-height: 1.3;
    text-align: center;
    white-space: nowrap;
  }
</style>
