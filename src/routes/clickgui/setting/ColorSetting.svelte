<script lang="ts">
    import "@simonwep/pickr/dist/themes/classic.min.css";
    import "./pickr.scss";
    import {createEventDispatcher, onMount} from "svelte";
    import type {ColorSetting, ModuleSetting,} from "../../../integration/types.js";
    import Pickr from "@simonwep/pickr";
    import {convertToSpacedString, spaceSeperatedNames} from "../../../theme/theme_config";
    import {intToRgba, rgbaToHex, rgbaToInt} from "../../../integration/util";
    import {escapeLayer} from "../../../integration/escape";

    export let setting: ModuleSetting;

    const cSetting = setting as ColorSetting;

    const dispatch = createEventDispatcher();

    let colorPicker: HTMLElement;
    let pickr: Pickr;
    let hidden = true;

    let hex = rgbaToHex(intToRgba(cSetting.value));

    const layer = escapeLayer(() => hidden = true);
    $: layer.setOpen(!hidden);

    onMount(() => {
        pickr = Pickr.create({
            el: colorPicker,
            theme: "classic",
            showAlways: true,
            inline: true,
            default: rgbaToHex(intToRgba(cSetting.value)),

            components: {
                preview: false,
                opacity: true,
                hue: true,

                interaction: {
                    hex: false,
                    rgba: false,
                    hsla: false,
                    hsva: false,
                    cmyk: false,
                    input: false,
                    clear: false,
                    save: false,
                },
            },
        });

        pickr.setColor(hex, true);

        pickr.on("change", (v: any) => {
            hex = v.toHEXA().toString();

            const [r, g, b, a] = v.toRGBA();
            const rgba = [r, g, b, a * 255];

            cSetting.value = rgbaToInt(rgba);
            setting = { ...cSetting };
            dispatch("change");
        });
    });

    function handleValueInput() {
        pickr.setColor(hex);
    }
</script>

<div class="setting">
    <div class="name">{$spaceSeperatedNames ? convertToSpacedString(cSetting.name) : cSetting.name}</div>
    <div class="value-spot">
        <input
            class="value"
            bind:value={hex}
            on:input={handleValueInput}
        />
        <!-- svelte-ignore a11y_consider_explicit_label -->
        <button
            class="color-pickr-button"
            on:click={() => (hidden = !hidden)}
            style="background-color: {hex};"
        ></button>
    </div>
    <!-- svelte-ignore a11y_consider_explicit_label -->
    <div class="color-picker" class:hidden>
        <!-- svelte-ignore element_invalid_self_closing_tag -->
        <button bind:this={colorPicker} />
    </div>
</div>

<style lang="scss">

    .setting {
        display: grid;
        grid-template-areas:
            "a b"
            "c c";
        padding: 9px 0;
        align-items: center;
    }

    .name {
        grid-area: a;
        font-weight: 600;
        color: var(--md-on-surface);
        font-size: 13px;
    }

    .hidden {
        height: 0px;
        display: none;
    }

    .value {
        font-weight: 500;
        color: var(--md-on-surface-variant);
        text-align: right;
        font-size: 12px;
        cursor: text;
        text-transform: uppercase;
        background-color: transparent;
        border: none;
        border-radius: 14px;
        padding: 4px 8px;
        margin: 0 8px 0 auto;
        width: 70px;
        font-family: monospace;
        transition: background-color .18s ease, color .18s ease;

        &:hover {
            background-color: var(--md-surface-container-high);
        }

        &:focus {
            outline: 1px solid var(--md-primary);
            color: var(--md-on-surface);
        }
    }

    .value-spot {
        grid-area: b;
        display: flex;
        align-items: center;
        justify-content: flex-end;
    }

    .color-picker {
        grid-area: c;
    }

    .color-pickr-button {
        margin: 0;
        width: 28px;
        height: 28px;
        border-radius: 14px;
        background-color: blue;
        border: 1px solid var(--md-outline);
        cursor: pointer;
        transition: border-color .18s ease, transform .15s ease;

        &:hover {
            border-color: var(--md-primary);
        }

        &:active {
            transform: scale(.95);
        }
    }

    .color-pickr-button:focus-visible {
        outline: 2px solid var(--md-primary);
        outline-offset: 2px;
    }
</style>
