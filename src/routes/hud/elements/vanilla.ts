export type EffectKind = "good" | "bad" | "neutral";

const GOOD_EFFECTS = [
    "speed",
    "haste",
    "strength",
    "instant_health",
    "jump_boost",
    "regeneration",
    "resistance",
    "fire_resistance",
    "water_breathing",
    "invisibility",
    "night_vision",
    "health_boost",
    "absorption",
    "saturation",
    "luck",
    "slow_falling",
    "conduit_power",
    "dolphins_grace",
    "hero_of_the_village"
];

const BAD_EFFECTS = [
    "slowness",
    "mining_fatigue",
    "instant_damage",
    "nausea",
    "blindness",
    "hunger",
    "weakness",
    "poison",
    "wither",
    "levitation",
    "unluck",
    "bad_omen",
    "darkness",
    "wind_charged",
    "weaving",
    "oozing",
    "infested"
];

const NEUTRAL_EFFECTS = [
    "glowing",
    "trial_omen",
    "raid_omen"
];

function buildEffectMap(): Record<string, EffectKind> {
    const map: Record<string, EffectKind> = {};

    for (const effect of GOOD_EFFECTS) {
        map[effect] = "good";
    }
    for (const effect of BAD_EFFECTS) {
        map[effect] = "bad";
    }
    for (const effect of NEUTRAL_EFFECTS) {
        map[effect] = "neutral";
    }

    return map;
}

const VANILLA_EFFECT_KINDS = buildEffectMap();

export function normalizeMinecraftId(id: string): string {
    return id.includes(":") ? id : `minecraft:${id}`;
}

function vanillaKey(id: string): string | null {
    if (!id) {
        return null;
    }

    if (!id.includes(":")) {
        return id;
    }

    const separator = id.indexOf(":");
    const namespace = id.slice(0, separator);
    return namespace === "minecraft" ? id.slice(separator + 1) : null;
}

export function getVanillaEffectKind(effectId: string): EffectKind | null {
    const key = vanillaKey(effectId);
    if (!key) {
        return null;
    }

    return VANILLA_EFFECT_KINDS[key] ?? null;
}

export function stripFormatting(text: string): string {
    return text.replace(/§./g, "");
}
