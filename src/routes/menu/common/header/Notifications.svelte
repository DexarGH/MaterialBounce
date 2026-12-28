<script lang="ts">
    import {pop, popOut} from "../../../../util/motion";
    import {notification, type TNotification} from "./notification_store";
    import {onMount, tick} from "svelte";

    let current: TNotification | null = null;
    let pending: TNotification | null = null;
    let visible = false;
    let leaving = false;
    let mounted = false;
    let dismissTimeout: ReturnType<typeof setTimeout> | undefined;

    function showPending() {
        if (!mounted) {
            return;
        }

        current = pending;
        pending = null;
        leaving = false;
        visible = current !== null;
    }

    async function hideCurrent() {
        clearTimeout(dismissTimeout);
        if (leaving || !current) {
            return;
        }

        leaving = true;
        await tick();
        if (mounted) {
            visible = false;
        }
    }

    function scheduleDismiss() {
        if (!mounted || leaving || !visible || !current) {
            return;
        }

        dismissTimeout = setTimeout(hideCurrent, (current.delay ?? 3) * 1000);
    }

    onMount(() => {
        mounted = true;
        const unsubscribe = notification.subscribe((value) => {
            if (!value) {
                return;
            }

            pending = {...value};
            notification.set(null);

            if (current) {
                hideCurrent();
            } else {
                showPending();
            }
        });

        return () => {
            mounted = false;
            unsubscribe();
            clearTimeout(dismissTimeout);
        };
    });
</script>

<div class="notifications">
    {#if visible && current}
        <div class="notification"
             in:pop|global={{y: -18, from: 0.94, duration: 460}} out:popOut|global={{y: -12, from: 0.96, duration: 180}}
             on:introend={scheduleDismiss}
             on:outroend={showPending}>
            <div class="icon" class:error={current.error}>
                <img src="img/hud/notification/icon-info.svg" alt="info">
            </div>
            <div class="title">{current.title}</div>
            <div class="message">{current.message}</div>
        </div>
    {/if}
</div>

<style lang="scss">
  .notifications {
    position: relative;
    width: 340px;
    max-width: 100%;
  }

  .notification {
    position: relative;
    width: 100%;
    z-index: 1001;
    box-sizing: border-box;
    background-color: var(--menu-header-notification-background-color);
    border: 1px solid color-mix(in srgb, var(--md-on-surface) 8%, transparent);
    border-radius: 26px;
    box-shadow: var(--md-elevation-2);
    display: grid;
    grid-template-areas:
        "a b"
        "a c";
    grid-template-columns: max-content minmax(0, 1fr);
    align-items: center;
    column-gap: 12px;
    padding: 10px 16px 10px 10px;
    overflow: hidden;

    .title, .message {
      overflow-wrap: anywhere;
    }

    .title {
      color: var(--notification-title-color);
      font-weight: 600;
      font-size: 14px;
      grid-area: b;
      align-self: end;
    }

    .message {
      color: var(--notification-message-color);
      font-weight: 450;
      font-size: 12px;
      grid-area: c;
      align-self: start;
      margin-top: 2px;
    }

    .icon {
      grid-area: a;
      width: 42px;
      height: 42px;
      border-radius: 20px;
      background-color: var(--notification-info-color);
      display: flex;
      align-items: center;
      justify-content: center;

      img {
        width: 7px;
        height: 17px;
        filter: brightness(0);
        opacity: 0.82;
      }

      &.error {
        background-color: var(--notification-error-color);
      }
    }
  }
</style>
