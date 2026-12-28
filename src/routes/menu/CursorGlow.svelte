<script lang="ts">
    import {onMount} from "svelte";
    import {portal} from "../../integration/util";

    const POSITION_TIME_CONSTANT = 75;
    const OPACITY_TIME_CONSTANT = 68;

    let glow: HTMLDivElement;
    let targetX = 0;
    let targetY = 0;
    let currentX = 0;
    let currentY = 0;
    let opacity = 0;
    let started = false;
    let visible = false;
    let raf = 0;
    let lastFrameTime = 0;

    function schedule() {
        if (!raf) raf = requestAnimationFrame(frame);
    }

    function handleMove(event: PointerEvent) {
        if (event.pointerType === "touch") return;

        targetX = event.clientX;
        targetY = event.clientY;

        if (!started) {
            started = true;
            currentX = targetX;
            currentY = targetY;
        }

        visible = true;
        schedule();
    }

    function handleLeave() {
        visible = false;
        schedule();
    }

    function frame(now: number) {
        raf = 0;
        if (!glow || !started) return;

        const delta = lastFrameTime === 0 ? 16.67 : Math.min(64, Math.max(0, now - lastFrameTime));
        lastFrameTime = now;
        const positionFactor = 1 - Math.exp(-delta / POSITION_TIME_CONSTANT);
        const opacityFactor = 1 - Math.exp(-delta / OPACITY_TIME_CONSTANT);

        const dx = targetX - currentX;
        const dy = targetY - currentY;

        if (Math.abs(dx) > 0.05 || Math.abs(dy) > 0.05) {
            currentX += dx * positionFactor;
            currentY += dy * positionFactor;
        } else {
            currentX = targetX;
            currentY = targetY;
        }

        const targetOpacity = visible ? 1 : 0;
        if (Math.abs(opacity - targetOpacity) > 0.01) {
            opacity += (targetOpacity - opacity) * opacityFactor;
        } else {
            opacity = targetOpacity;
        }

        glow.style.transform = `translate3d(${currentX.toFixed(2)}px, ${currentY.toFixed(2)}px, 0)`;
        glow.style.opacity = opacity.toFixed(3);

        const stillMoving = Math.abs(targetX - currentX) > 0.05
            || Math.abs(targetY - currentY) > 0.05
            || opacity !== targetOpacity;

        if (stillMoving) {
            schedule();
        } else {
            lastFrameTime = 0;
        }
    }

    onMount(() => {
        window.addEventListener("pointermove", handleMove, {passive: true});
        document.documentElement.addEventListener("pointerleave", handleLeave);

        return () => {
            window.removeEventListener("pointermove", handleMove);
            document.documentElement.removeEventListener("pointerleave", handleLeave);
            cancelAnimationFrame(raf);
        };
    });
</script>

<div
        class="cursor-glow"
        bind:this={glow}
        use:portal
        aria-hidden="true"
></div>

<style lang="scss">
  .cursor-glow {
    position: fixed;
    top: 0;
    left: 0;
    width: 16px;
    height: 16px;
    margin: -8px 0 0 -8px;
    border-radius: 50%;
    pointer-events: none;
    z-index: 9999;
    opacity: 0;
    background: radial-gradient(
            circle,
            rgba(255, 255, 255, 0.92) 0%,
            color-mix(in srgb, var(--accent-color) 70%, transparent) 52%,
            transparent 78%
    );
    box-shadow: 0 0 12px color-mix(in srgb, var(--accent-color) 46%, transparent);
    will-change: transform, opacity;
  }
</style>
