<script lang="ts">
    import {listen} from "../../../integration/ws";
    import type {ClientPlayerDataEvent, ClientPlayerEffectEvent} from "../../../integration/events";
    import type {StatusEffect} from "../../../integration/types";
    import {effectTextureUrl} from "../../../integration/rest";
    import {getVanillaEffectKind, type EffectKind} from "./vanilla";

    interface VisibleEffect extends StatusEffect {
        kind: EffectKind;
    }

    let effects: VisibleEffect[] = [];

    const ROMAN_NUMERALS: [number, string][] = [
        [1000, "M"],
        [900, "CM"],
        [500, "D"],
        [400, "CD"],
        [100, "C"],
        [90, "XC"],
        [50, "L"],
        [40, "XL"],
        [10, "X"],
        [9, "IX"],
        [5, "V"],
        [4, "IV"],
        [1, "I"]
    ];

    function setEffects(next: StatusEffect[]) {
        effects = (next ?? []).flatMap(effect => {
            const kind = getVanillaEffectKind(effect.effect);
            if (!kind) {
                return [];
            }

            return [{...effect, kind}];
        });
    }

    listen("clientPlayerData", (event: ClientPlayerDataEvent) => {
        setEffects(event.playerData.effects);
    });

    listen("clientPlayerEffect", (event: ClientPlayerEffectEvent) => {
        setEffects(event.effects);
    });

    function formatTime(duration: number, infinite: boolean): string {
        if (infinite || duration === -1) {
            return "*:*";
        }

        const totalSeconds = Math.floor(duration / 20);
        const minutes = Math.floor(totalSeconds / 60);
        const seconds = totalSeconds % 60;

        return `${minutes}:${seconds.toString().padStart(2, "0")}`;
    }

    function toRoman(value: number): string {
        let remaining = value;
        let result = "";

        for (const [number, numeral] of ROMAN_NUMERALS) {
            while (remaining >= number) {
                result += numeral;
                remaining -= number;
            }
        }

        return result || value.toString();
    }

    function formatAmplifier(amplifier: number): string {
        const level = amplifier + 1;
        return level > 1 ? toRoman(level) : "";
    }
</script>

{#if effects.length > 0}
    <div class="effects">
        <div class="header">
            <span class="title">Potions</span>
        </div>
        <div class="card">
            {#each effects as e (e.effect)}
                <div class="row">
                    <img class="icon" src={effectTextureUrl(e.effect)} alt={e.localizedName} draggable="false"/>
                    <span class="name {e.kind}">
                        {e.localizedName}{#if e.amplifier > 0}&nbsp;<span class="amplifier">{formatAmplifier(e.amplifier)}</span>{/if}
                    </span>
                    <span class="timer">{formatTime(e.duration, e.infinite)}</span>
                </div>
            {/each}
        </div>
    </div>
{/if}

<style lang="scss">
  .effects {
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
    font-weight: 600;
    text-overflow: ellipsis;
    white-space: nowrap;

    &.good {
      color: var(--success-color);
    }

    &.bad {
      color: var(--md-error);
    }

    &.neutral {
      color: var(--md-on-surface);
    }
  }

  .amplifier {
    color: inherit;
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
