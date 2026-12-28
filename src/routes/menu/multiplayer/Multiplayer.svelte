<script lang="ts">
    import {onDestroy, onMount} from "svelte";
    import {pop, popOut} from "../../../util/motion";
    import AddServerModal from "./AddServerModal.svelte";
    import EditServerModal from "./EditServerModal.svelte";
    import TextComponent from "../common/TextComponent.svelte";
    import Notifications from "../common/header/Notifications.svelte";
    import Switch from "../../clickgui/setting/common/Switch.svelte";
    import WrappedSetting from "../common/setting/WrappedSetting.svelte";
    import {
        getClientInfo,
        getCurrentProxy,
        getLanServers,
        getModule,
        getProtocols,
        getSelectedProtocol,
        getSession,
        getSpooferSettings,
        openLink,
        openScreen,
        orderServers,
        removeServer as removeServerRest,
        setModuleEnabled,
        setSelectedProtocol,
        setSpooferSettings
    } from "../../../integration/rest";
    import type {
        ClientInfo,
        ConfigurableSetting,
        Protocol,
        Proxy,
        Server,
        Session
    } from "../../../integration/types";
    import {REST_BASE} from "../../../integration/host";
    import {setItem} from "../../../integration/persistent_storage";
    import {escapeLayer} from "../../../integration/escape";
    import {listen} from "../../../integration/ws";
    import {
        clearServerPrefetch,
        lanServersStore,
        prefetchServers,
        refreshServersStore,
        serversStore
    } from "./server_store";
    import {
        isAutoDetect,
        protocolIcon,
        protocolIconFor,
        protocolLabel
    } from "./protocol_icons";
    import {
        connectWithServerProtocol,
        readServerProtocolOverrides,
        restorePendingGlobalProtocol,
        saveServerProtocolOverride,
        serverProtocolOverrideFor,
        type ServerProtocolOverrides
    } from "./protocol_overrides";

    let onlineOnly = false;
    let searchQuery = "";
    let addServerModalVisible = false;
    let editServerModalVisible = false;
    let currentEditServer: Server | null = null;
    let selectedKey = "";
    let refreshing = false;
    let directAddress = localStorage.getItem("multiplayer_direct_connect_address") ?? "";
    let searchInput: HTMLInputElement;
    let clientInfo: ClientInfo | null = null;
    let autoConfig = false;
    let spooferConfigurable: ConfigurableSetting | null = null;
    let protocols: Protocol[] = [];
    let selectedProtocol: Protocol = {name: "", version: -1};
    let session: Session | null = null;
    let currentProxy: Proxy | null = null;
    let lanPollInterval: ReturnType<typeof setInterval> | null = null;
    let protocolMenuOpen = false;
    let protocolMenuElement: HTMLElement;
    let protocolMenuButton: HTMLButtonElement;
    let serverOverrides: ServerProtocolOverrides = readServerProtocolOverrides();
    let serverProtocolMenuOpen = false;
    let serverProtocolMenuElement: HTMLElement;

    $: servers = $serversStore;
    $: lanServers = $lanServersStore;
    $: allServers = [...servers, ...lanServers];
    $: onlineCount = allServers.filter(server => server.ping > 0).length;
    $: renderedServers = allServers.filter(server => serverMatches(server, onlineOnly, searchQuery));
    $: selectedServer = renderedServers.find(server => serverKey(server) === selectedKey) ?? renderedServers[0] ?? null;
    $: viaFabricPlusAvailable = clientInfo?.viaFabricPlus === true || protocols.length > 1;
    $: selectedProtocolLabel = protocolLabel(selectedProtocol);
    $: selectedProtocolIcon = protocolIconFor(selectedProtocol);
    $: globalProtocolIcon = selectedProtocolIcon;
    $: selectedServerOverride = selectedServer ? serverProtocolOverrideFor(serverOverrides, selectedServer.address) : null;
    $: serverProtocolLocked = isAutoDetect(selectedProtocol);
    $: serverProtocolValue = serverProtocolLocked ? selectedProtocol : selectedServerOverride ?? selectedProtocol;
    $: serverProtocolIcon = protocolIconFor(serverProtocolValue);
    $: serverProtocolDisplayLabel = serverProtocolLocked || !selectedServerOverride
            ? `Global — ${selectedProtocolLabel}`
            : protocolLabel(selectedServerOverride);
    $: if (serverProtocolLocked) {
        serverProtocolMenuOpen = false;
    }

    const protocolLayer = escapeLayer(() => (protocolMenuOpen = false));
    $: protocolLayer.setOpen(protocolMenuOpen);
    const serverProtocolLayer = escapeLayer(() => (serverProtocolMenuOpen = false));
    $: serverProtocolLayer.setOpen(serverProtocolMenuOpen);

    function serverKey(server: Server): string {
        return `${server.lan ? "lan" : "saved"}:${server.id}:${server.address}`;
    }

    function serverMatches(server: Server, onlyOnline: boolean, query: string): boolean {
        if (onlyOnline && server.ping <= 0) {
            return false;
        }

        const normalized = query.trim().toLowerCase();
        if (!normalized) {
            return true;
        }

        return `${server.name} ${server.address} ${server.version}`.toLowerCase().includes(normalized);
    }

    function isSelected(server: Server): boolean {
        return selectedServer !== null && serverKey(server) === serverKey(selectedServer);
    }

    function serverIcon(server: Server): string {
        return server.ping < 0 || !server.icon
            ? `${REST_BASE}/api/v1/client/resource?id=minecraft:textures/misc/unknown_server.png`
            : `data:image/png;base64,${server.icon}`;
    }

    function hasMotd(server: Server): boolean {
        const label = server.label;
        if (!label) {
            return false;
        }
        if (typeof label === "string") {
            return label.trim().length > 0;
        }
        return Boolean(label.text?.trim() || label.extra?.length);
    }

    function pingTone(ping: number): string {
        if (ping < 0) {
            return "offline";
        }
        if (ping === 0) {
            return "pending";
        }
        if (ping <= 50) {
            return "good";
        }
        if (ping <= 100) {
            return "fair";
        }
        return "poor";
    }

    function pingLabel(server: Server): string {
        if (server.ping > 0) {
            return `${server.ping} ms`;
        }
        return server.ping === 0 ? "Pinging" : "Offline";
    }

    function statusLabel(server: Server): string {
        if (server.ping > 0) {
            return server.lan ? "LAN server" : "Online";
        }
        return server.ping === 0 ? "Pinging" : "Offline";
    }

    function playersLabel(server: Server): string {
        if (server.players.max > 0) {
            return `${server.players.online} / ${server.players.max}`;
        }
        return "—";
    }

    function resourcePackLabel(policy: string): string {
        if (policy === "Prompt") {
            return "Ask each time";
        }
        return policy || "—";
    }

    function sessionInitial(): string {
        const match = session?.username?.trim().match(/[a-z0-9]/i);
        return match ? match[0].toUpperCase() : "?";
    }

    async function refreshServers() {
        refreshing = true;
        try {
            await refreshServersStore();
        } finally {
            refreshing = false;
        }
    }

    async function refreshLanServers() {
        try {
            lanServersStore.set(await getLanServers());
        } catch (error) {
            console.error("[Multiplayer] Failed to refresh LAN servers", error);
        }
    }

    async function joinServer(server: Server) {
        await connectWithServerProtocol(server.address);
    }

    async function removeServer(index: number) {
        await removeServerRest(index);
        await refreshServers();
    }

    function canMove(server: Server | null, delta: number): boolean {
        if (!server || server.lan) {
            return false;
        }
        const index = servers.findIndex(entry => entry.id === server.id);
        const target = index + delta;
        return index >= 0 && target >= 0 && target < servers.length;
    }

    async function moveSelected(delta: number) {
        if (!selectedServer || !canMove(selectedServer, delta)) {
            return;
        }

        const index = servers.findIndex(entry => entry.id === selectedServer!.id);
        const target = index + delta;
        const order = servers.map(entry => entry.id);
        [order[index], order[target]] = [order[target], order[index]];
        await orderServers(order);
        await refreshServers();
    }

    function editSelected() {
        if (!selectedServer || selectedServer.lan) {
            return;
        }
        currentEditServer = selectedServer;
        editServerModalVisible = true;
    }

    async function removeSelected() {
        if (!selectedServer || selectedServer.lan) {
            return;
        }
        await removeServer(selectedServer.id);
    }

    async function connectDirect() {
        const address = directAddress.trim();
        if (!address) {
            return;
        }

        directAddress = address;
        localStorage.setItem("multiplayer_direct_connect_address", address);
        await setItem("multiplayer_direct_connect_address", address);
        await connectWithServerProtocol(address);
    }

    function handleDirectKeydown(event: KeyboardEvent) {
        if (event.key === "Enter") {
            event.preventDefault();
            void connectDirect();
        }
    }

    function handleWindowKeydown(event: KeyboardEvent) {
        if (addServerModalVisible || editServerModalVisible) {
            return;
        }

        if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "k") {
            event.preventDefault();
            searchInput?.focus();
            searchInput?.select();
        }
    }

    function handleWindowClick(event: MouseEvent) {
        if (protocolMenuOpen && protocolMenuElement && !protocolMenuElement.contains(event.target as Node)) {
            protocolMenuOpen = false;
        }
        if (serverProtocolMenuOpen && serverProtocolMenuElement && !serverProtocolMenuElement.contains(event.target as Node)) {
            serverProtocolMenuOpen = false;
        }
    }

    function toggleProtocolMenu() {
        if (!viaFabricPlusAvailable) {
            protocolMenuOpen = false;
            return;
        }
        protocolMenuOpen = !protocolMenuOpen;
    }

    function toggleServerProtocolMenu() {
        if (!viaFabricPlusAvailable || serverProtocolLocked) {
            serverProtocolMenuOpen = false;
            return;
        }
        serverProtocolMenuOpen = !serverProtocolMenuOpen;
    }

    async function chooseServerProtocol(protocol: Protocol | null) {
        serverProtocolMenuOpen = false;
        if (!selectedServer) {
            return;
        }
        serverOverrides = await saveServerProtocolOverride(selectedServer.address, protocol);
    }

    async function loadMeta() {
        try {
            await restorePendingGlobalProtocol();
        } catch (error) {
            console.error("[Multiplayer] Failed to restore global protocol", error);
        }
        serverOverrides = readServerProtocolOverrides();

        const results = await Promise.allSettled([
            getClientInfo(),
            getSpooferSettings(),
            getModule("AutoConfig"),
            getProtocols(),
            getSelectedProtocol()
        ]);

        const [info, spoofer, autoConfigModule, loadedProtocols, currentProtocol] = results;
        if (info.status === "fulfilled") {
            clientInfo = info.value;
        }
        if (spoofer.status === "fulfilled") {
            spooferConfigurable = spoofer.value;
        }
        if (autoConfigModule.status === "fulfilled") {
            autoConfig = autoConfigModule.value.enabled;
        }
        if (loadedProtocols.status === "fulfilled") {
            protocols = loadedProtocols.value;
        }
        if (currentProtocol.status === "fulfilled") {
            selectedProtocol = currentProtocol.value;
        }
    }

    async function refreshFooter() {
        const [sessionResult, proxyResult] = await Promise.allSettled([
            getSession(),
            getCurrentProxy()
        ]);

        if (sessionResult.status === "fulfilled") {
            session = sessionResult.value;
        } else {
            console.error("[Multiplayer] Failed to read session", sessionResult.reason);
        }

        currentProxy = proxyResult.status === "fulfilled" ? proxyResult.value : null;
    }

    async function changeProtocolVersion(protocol: Protocol) {
        protocolMenuOpen = false;
        if (protocol.version === selectedProtocol.version) {
            return;
        }

        await setSelectedProtocol(protocol);
        selectedProtocol = await getSelectedProtocol();
    }

    async function updateSpooferSettings() {
        if (!spooferConfigurable) {
            return;
        }

        await setSpooferSettings(spooferConfigurable);
        spooferConfigurable = await getSpooferSettings();
    }

    async function updateAutoConfigState() {
        await setModuleEnabled("AutoConfig", autoConfig);
    }

    listen("session", () => {
        void refreshFooter();
    });

    listen("proxyCheckResult", () => {
        void refreshFooter();
    });

    onMount(() => {
        prefetchServers();
        void loadMeta();
        void refreshFooter();
        lanPollInterval = setInterval(refreshLanServers, 3000);
    });

    onDestroy(() => {
        if (lanPollInterval !== null) {
            clearInterval(lanPollInterval);
        }
        clearServerPrefetch();
    });
</script>

<svelte:window on:keydown={handleWindowKeydown} on:click={handleWindowClick}/>

<AddServerModal bind:visible={addServerModalVisible} on:serverAdd={refreshServers}/>

{#if currentEditServer}
    <EditServerModal bind:visible={editServerModalVisible}
                     address={currentEditServer.address}
                     name={currentEditServer.name}
                     on:serverEdit={refreshServers}
                     id={currentEditServer.id}
                     resourcePackPolicy={currentEditServer.resourcePackPolicy}/>
{/if}

<div class="notifications-layer">
    <Notifications/>
</div>

<div class="multiplayer-page">
    <section
            class="multiplayer-shell"
            aria-label="Multiplayer"
            in:pop|global={{y: 18, from: 0.96, duration: 440}}
            out:popOut|global={{y: 12, from: 0.98, duration: 200}}
    >
        <header class="shell-topbar">
            <div class="topbar-heading">
                <h1>Multiplayer</h1>
                <span class="topbar-stats">
                    {allServers.length} {allServers.length === 1 ? "server" : "servers"} · {onlineCount} online
                </span>
            </div>

            <div class="topbar-actions">
                <div class="online-chip">
                    <Switch bind:value={onlineOnly} name="Online only"/>
                </div>

                <button
                        class="tool-button"
                        class:busy={refreshing}
                        onclick={refreshServers}
                        disabled={refreshing}
                        type="button"
                >
                    <span class="refresh-glyph" aria-hidden="true">
                        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round">
                            <path d="M19.5 8.5V4.8l-2 2A7.6 7.6 0 0 0 5 9.3"/>
                            <path d="M4.5 15.5v3.7l2-2A7.6 7.6 0 0 0 19 14.7"/>
                        </svg>
                    </span>
                    <span>Refresh</span>
                </button>

                <div class="search-box">
                    <span class="search-icon" aria-hidden="true">
                        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round">
                            <circle cx="10.8" cy="10.8" r="6.6"/>
                            <path d="m15.7 15.7 4.3 4.3"/>
                        </svg>
                    </span>
                    <input
                            bind:this={searchInput}
                            bind:value={searchQuery}
                            placeholder="Search servers"
                            aria-label="Search servers"
                            spellcheck="false"
                            type="text"
                    >
                    {#if searchQuery}
                        <button
                                class="search-clear"
                                onclick={() => (searchQuery = "")}
                                aria-label="Clear search"
                                type="button"
                        >
                            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round">
                                <path d="m7 7 10 10M17 7 7 17"/>
                            </svg>
                        </button>
                    {:else}
                        <kbd>Ctrl K</kbd>
                    {/if}
                </div>

                <button
                        class="tool-button add-server"
                        onclick={() => (addServerModalVisible = true)}
                        type="button"
                >
                    <span aria-hidden="true">
                        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round">
                            <path d="M12 5v14M5 12h14"/>
                        </svg>
                    </span>
                    <span>Add server</span>
                </button>
            </div>
        </header>

        <div class="shell-body">
            <div class="list-pane">
                <div class="list-scroll" aria-label="Servers">
                    {#each renderedServers as server (serverKey(server))}
                        <button
                                class="server-row"
                                class:selected={isSelected(server)}
                                aria-pressed={isSelected(server)}
                                onclick={() => (selectedKey = serverKey(server))}
                                ondblclick={() => joinServer(server)}
                                type="button"
                        >
                            <img class="server-icon" src={serverIcon(server)} alt="" draggable="false">

                            <span class="server-main">
                                <span class="server-title-line">
                                    <span class="server-name">{server.name || server.address}</span>
                                    {#if server.lan}
                                        <span class="chip lan">LAN</span>
                                    {/if}
                                    {#if server.version}
                                        <span class="chip">{server.version}</span>
                                    {/if}
                                </span>
                                <span class="server-motd">
                                    {#if hasMotd(server)}
                                        <TextComponent
                                                allowPreformatting={true}
                                                preFormattingMonospace={false}
                                                fontSize={12}
                                                textComponent={server.label}
                                        />
                                    {:else}
                                        <span class="muted">{server.address}</span>
                                    {/if}
                                </span>
                            </span>

                            <span class="server-meta">
                                <span class="meta-block">
                                    <span class="meta-label">Players</span>
                                    <span class="meta-value">{playersLabel(server)}</span>
                                </span>
                                <span class="meta-block ping-block">
                                    <span class="meta-label">Ping</span>
                                    <span class="meta-value">
                                        <span class="ping-dot {pingTone(server.ping)}" aria-hidden="true"></span>
                                        {pingLabel(server)}
                                    </span>
                                </span>
                            </span>
                        </button>
                    {:else}
                        <div class="list-empty">
                            <span class="empty-icon" aria-hidden="true">
                                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round">
                                    <circle cx="12" cy="12" r="8.5"/>
                                    <path d="M3.8 12h16.4M12 3.5c2.6 2.4 4 5.3 4 8.5s-1.4 6.1-4 8.5c-2.6-2.4-4-5.3-4-8.5s1.4-6.1 4-8.5Z"/>
                                </svg>
                            </span>
                            <strong>{allServers.length === 0 ? "No servers yet" : "No servers found"}</strong>
                            <span>
                                {allServers.length === 0
                                    ? "Add your first server to see it here."
                                    : "Try changing your search or filters."}
                            </span>
                            {#if allServers.length === 0}
                                <button class="small-action" onclick={() => (addServerModalVisible = true)} type="button">
                                    Add server
                                </button>
                            {/if}
                        </div>
                    {/each}
                </div>

                <div class="direct-bar">
                    <div class="direct-input-wrap">
                        <span class="direct-icon" aria-hidden="true">
                            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">
                                <circle cx="12" cy="12" r="8.5"/>
                                <path d="M3.8 12h16.4M12 3.5c2.6 2.4 4 5.3 4 8.5s-1.4 6.1-4 8.5c-2.6-2.4-4-5.3-4-8.5s1.4-6.1 4-8.5Z"/>
                            </svg>
                        </span>
                        <input
                                class="direct-input"
                                bind:value={directAddress}
                                onkeydown={handleDirectKeydown}
                                placeholder="Server address"
                                aria-label="Direct connect server address"
                                spellcheck="false"
                                type="text"
                        >
                        <button
                                class="direct-connect"
                                onclick={connectDirect}
                                disabled={directAddress.trim().length === 0}
                                type="button"
                        >
                            Connect
                        </button>
                    </div>

                    <div class="protocol-group">
                        <div class="protocol-picker" bind:this={protocolMenuElement}>
                            <button
                                    class="select-wrap"
                                    class:open={protocolMenuOpen}
                                    bind:this={protocolMenuButton}
                                    onclick={toggleProtocolMenu}
                                    disabled={!viaFabricPlusAvailable}
                                    aria-haspopup="listbox"
                                    aria-expanded={viaFabricPlusAvailable && protocolMenuOpen}
                                    aria-label="Protocol version"
                                    type="button"
                            >
                                <span class="select-prefix">Protocol</span>
                                <span class="select-value">
                                    {#if selectedProtocolIcon}
                                        <img class="protocol-icon" src={selectedProtocolIcon} alt="" draggable="false">
                                    {/if}
                                    {selectedProtocolLabel}
                                </span>
                                {#if viaFabricPlusAvailable}
                                    <span class="select-chevron" aria-hidden="true">
                                        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                                            <path d="m7 10 5 5 5-5"/>
                                        </svg>
                                    </span>
                                {/if}
                            </button>

                            {#if protocolMenuOpen && viaFabricPlusAvailable}
                                <div
                                        class="protocol-menu"
                                        role="listbox"
                                        aria-label="Protocol versions"
                                        in:pop|global={{y: -6, from: 0.97, duration: 260}}
                                        out:popOut|global={{y: -4, from: 0.98, duration: 120}}
                                >
                                    {#each protocols as protocol (protocol.name)}
                                        {@const icon = protocolIcon(protocol.name)}
                                        <button
                                                class="protocol-option"
                                                class:active={protocol.version === selectedProtocol.version}
                                                role="option"
                                                aria-selected={protocol.version === selectedProtocol.version}
                                                onclick={() => changeProtocolVersion(protocol)}
                                                type="button"
                                        >
                                            <span class="protocol-option-label">
                                                {#if icon}
                                                    <img class="protocol-icon" src={icon} alt="" draggable="false">
                                                {:else}
                                                    <span class="protocol-icon protocol-icon-fallback" aria-hidden="true">
                                                        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">
                                                            <path d="M12 3 4 7.5v9L12 21l8-4.5v-9L12 3Z"/>
                                                            <path d="M4 7.5 12 12l8-4.5M12 12v9"/>
                                                        </svg>
                                                    </span>
                                                {/if}
                                                <span>{protocol.name}</span>
                                            </span>
                                            {#if protocol.version === selectedProtocol.version}
                                                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                                                    <path d="m5 12.5 4.5 4.5L19 7.5"/>
                                                </svg>
                                            {/if}
                                        </button>
                                    {/each}
                                </div>
                            {/if}
                        </div>

                        {#if viaFabricPlusAvailable}
                            <button
                                    class="vfp-button"
                                    onclick={() => openScreen("viafabricplus_protocol_selection")}
                                    type="button"
                            >
                                ViaFabricPlus
                            </button>
                        {:else}
                            <button
                                    class="vfp-button"
                                    onclick={() => openLink("VIAFABRICPLUS")}
                                    type="button"
                            >
                                Install ViaFabricPlus
                            </button>
                        {/if}
                    </div>
                </div>
            </div>

            <aside class="details-pane" aria-label="Server details">
                {#if selectedServer}
                    <div class="details-scroll">
                        <div class="details-hero">
                            <img class="details-icon" src={serverIcon(selectedServer)} alt="" draggable="false">
                            <div class="details-identity">
                                <div class="details-title">{selectedServer.name || selectedServer.address}</div>
                                <div class="details-address">{selectedServer.address}</div>
                            </div>
                        </div>

                        <button class="join-button" onclick={() => joinServer(selectedServer)} type="button">
                            Join server
                        </button>

                        <div class="info-card">
                            <div class="info-row">
                                <span class="info-label">Status</span>
                                <span class="info-value status-value">
                                    <span class="ping-dot {pingTone(selectedServer.ping)}" aria-hidden="true"></span>
                                    {statusLabel(selectedServer)}
                                </span>
                            </div>
                            <div class="info-row">
                                <span class="info-label">Ping</span>
                                <span class="info-value">{pingLabel(selectedServer)}</span>
                            </div>
                            <div class="info-row">
                                <span class="info-label">Players</span>
                                <span class="info-value">{playersLabel(selectedServer)}</span>
                            </div>
                            <div class="info-row">
                                <span class="info-label">Version</span>
                                <span class="info-value">{selectedServer.version || "—"}</span>
                            </div>
                            <div class="info-row">
                                <span class="info-label">Resource packs</span>
                                <span class="info-value">{resourcePackLabel(selectedServer.resourcePackPolicy)}</span>
                            </div>
                        </div>

                        <div class="motd-card">
                            <div class="section-label">Message of the day</div>
                            <div class="motd-body">
                                {#if hasMotd(selectedServer)}
                                    <TextComponent
                                            allowPreformatting={true}
                                            preFormattingMonospace={false}
                                            fontSize={13}
                                            textComponent={selectedServer.label}
                                    />
                                {:else}
                                    <span class="muted">No description provided.</span>
                                {/if}
                            </div>
                        </div>

                        <div class="client-options">
                            <div class="section-label">Client</div>
                            <div class="client-card">
                                <Switch bind:value={autoConfig} name="Auto Config" on:change={updateAutoConfigState}/>
                                {#if spooferConfigurable}
                                    <WrappedSetting
                                            bind:value={spooferConfigurable}
                                            on:change={updateSpooferSettings}
                                            path="multiplayer.spoofer"
                                    />
                                {/if}
                                {#if viaFabricPlusAvailable}
                                    <div class="server-protocol" bind:this={serverProtocolMenuElement}>
                                        <div class="server-protocol-row">
                                            <span class="server-protocol-title">Server protocol</span>
                                            <button
                                                    class="server-protocol-trigger"
                                                    class:open={serverProtocolMenuOpen}
                                                    onclick={toggleServerProtocolMenu}
                                                    disabled={serverProtocolLocked}
                                                    aria-haspopup="listbox"
                                                    aria-expanded={!serverProtocolLocked && serverProtocolMenuOpen}
                                                    aria-label="Protocol for this server"
                                                    type="button"
                                            >
                                                <span class="server-protocol-value">
                                                    {#if serverProtocolIcon}
                                                        <img class="protocol-icon" src={serverProtocolIcon} alt="" draggable="false">
                                                    {/if}
                                                    <span>{serverProtocolDisplayLabel}</span>
                                                </span>
                                                {#if !serverProtocolLocked}
                                                    <span class="select-chevron" aria-hidden="true">
                                                        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                                                            <path d="m7 10 5 5 5-5"/>
                                                        </svg>
                                                    </span>
                                                {/if}
                                            </button>
                                        </div>
                                        {#if serverProtocolLocked}
                                            <span class="server-protocol-hint">
                                                Choose a fixed global protocol to override per server.
                                            </span>
                                        {/if}
                                        {#if serverProtocolMenuOpen && !serverProtocolLocked}
                                            <div
                                                    class="protocol-menu server-protocol-menu"
                                                    role="listbox"
                                                    aria-label="Protocols for this server"
                                                    in:pop|global={{y: -6, from: 0.97, duration: 260}}
                                                    out:popOut|global={{y: -4, from: 0.98, duration: 120}}
                                            >
                                                <button
                                                        class="protocol-option"
                                                        class:active={!selectedServerOverride}
                                                        role="option"
                                                        aria-selected={!selectedServerOverride}
                                                        onclick={() => chooseServerProtocol(null)}
                                                        type="button"
                                                >
                                                    <span class="protocol-option-label">
                                                        {#if globalProtocolIcon}
                                                            <img class="protocol-icon" src={globalProtocolIcon} alt="" draggable="false">
                                                        {/if}
                                                        <span class="protocol-option-copy">
                                                            <span>Use global</span>
                                                            <span class="protocol-option-hint">{selectedProtocolLabel}</span>
                                                        </span>
                                                    </span>
                                                    {#if !selectedServerOverride}
                                                        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                                                            <path d="m5 12.5 4.5 4.5L19 7.5"/>
                                                        </svg>
                                                    {/if}
                                                </button>
                                                <div class="protocol-divider" role="separator"></div>
                                                {#each protocols as protocol (protocol.name)}
                                                    {@const icon = protocolIcon(protocol.name)}
                                                    <button
                                                            class="protocol-option"
                                                            class:active={selectedServerOverride?.version === protocol.version}
                                                            role="option"
                                                            aria-selected={selectedServerOverride?.version === protocol.version}
                                                            onclick={() => chooseServerProtocol(protocol)}
                                                            type="button"
                                                    >
                                                        <span class="protocol-option-label">
                                                            {#if icon}
                                                                <img class="protocol-icon" src={icon} alt="" draggable="false">
                                                            {:else}
                                                                <span class="protocol-icon protocol-icon-fallback" aria-hidden="true">
                                                                    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">
                                                                        <path d="M12 3 4 7.5v9L12 21l8-4.5v-9L12 3Z"/>
                                                                        <path d="M4 7.5 12 12l8-4.5M12 12v9"/>
                                                                    </svg>
                                                                </span>
                                                            {/if}
                                                            <span>{protocol.name}</span>
                                                        </span>
                                                        {#if selectedServerOverride?.version === protocol.version}
                                                            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                                                                <path d="m5 12.5 4.5 4.5L19 7.5"/>
                                                            </svg>
                                                        {/if}
                                                    </button>
                                                {/each}
                                            </div>
                                        {/if}
                                    </div>
                                {/if}
                            </div>
                        </div>
                    </div>

                    <div class="details-actions">
                        <button
                                class="action-btn"
                                disabled={!canMove(selectedServer, -1)}
                                onclick={() => moveSelected(-1)}
                                type="button"
                        >
                            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                                <path d="M12 19V5M6 11l6-6 6 6"/>
                            </svg>
                            <span>Up</span>
                        </button>
                        <button
                                class="action-btn"
                                disabled={!canMove(selectedServer, 1)}
                                onclick={() => moveSelected(1)}
                                type="button"
                        >
                            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                                <path d="M12 5v14M6 13l6 6 6-6"/>
                            </svg>
                            <span>Down</span>
                        </button>
                        <button
                                class="action-btn"
                                disabled={selectedServer.lan}
                                onclick={editSelected}
                                type="button"
                        >
                            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                                <path d="M4.5 19.5h4.2L19 9.2l-4.2-4.2L4.5 15.3v4.2Z"/>
                                <path d="m13.6 6.2 4.2 4.2"/>
                            </svg>
                            <span>Edit</span>
                        </button>
                        <button
                                class="action-btn danger"
                                disabled={selectedServer.lan}
                                onclick={removeSelected}
                                type="button"
                        >
                            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                                <path d="M5 7h14M9.5 7V4.8h5V7M7 7l.8 12h8.4L17 7M10.2 10.8v4.8M13.8 10.8v4.8"/>
                            </svg>
                            <span>Remove</span>
                        </button>
                    </div>
                {:else}
                    <div class="details-empty">
                        <span class="empty-icon" aria-hidden="true">
                            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round">
                                <rect x="3.5" y="5" width="17" height="14" rx="4"/>
                                <path d="M8 10.5h8M8 14h5"/>
                            </svg>
                        </span>
                        <strong>{allServers.length === 0 ? "No server selected" : "Nothing to show"}</strong>
                        <span>
                            {allServers.length === 0
                                ? "Add a server to see its details here."
                                : "Adjust your search or filters."}
                        </span>
                    </div>
                {/if}
            </aside>
        </div>
    </section>

    <footer class="multiplayer-footer">
        <div class="footer-left">
            <button
                    class="footer-chip"
                    onclick={() => openScreen("altmanager")}
                    aria-label="Manage account"
                    type="button"
            >
                <span class="footer-avatar">
                    {#if session?.avatar}
                        <img src={session.avatar} alt="" draggable="false">
                    {:else}
                        {sessionInitial()}
                    {/if}
                </span>
                <span class="footer-chip-text">
                    <span>{session?.username ?? "Account"}</span>
                    {#if session?.service}
                        <small>{session.service}</small>
                    {/if}
                </span>
            </button>

            <button
                    class="footer-chip"
                    onclick={() => openScreen("proxymanager")}
                    aria-label="Manage proxy"
                    type="button"
            >
                <span class="footer-chip-icon" class:active={currentProxy !== null} aria-hidden="true">
                    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">
                        <circle cx="12" cy="12" r="8.5"/>
                        <path d="M3.8 12h16.4M12 3.5c2.6 2.4 4 5.3 4 8.5s-1.4 6.1-4 8.5c-2.6-2.4-4-5.3-4-8.5s1.4-6.1 4-8.5Z"/>
                    </svg>
                </span>
                <span class="footer-chip-text">
                    <span>Proxy</span>
                    <small class:active={currentProxy !== null}>{currentProxy ? "On" : "Off"}</small>
                </span>
            </button>
        </div>

        <button
                class="footer-close"
                onclick={() => openScreen("title")}
                aria-label="Back to title"
                type="button"
        >
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round">
                <path d="m6.5 6.5 11 11M17.5 6.5l-11 11"/>
            </svg>
        </button>

        <div class="footer-spacer" aria-hidden="true"></div>
    </footer>
</div>

<style lang="scss">
  .notifications-layer {
    position: fixed;
    top: 18px;
    right: 24px;
    z-index: 1002;
    width: 340px;
    max-width: calc(100vw - 48px);
    pointer-events: none;
  }

  .multiplayer-page {
    --shell-width: min(1820px, 100%);
    position: fixed;
    inset: 0;
    z-index: 5;
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    gap: clamp(10px, 1.4vh, 16px);
    padding: clamp(16px, 2.4vh, 30px) clamp(18px, 2.2vw, 48px);
    background-color: color-mix(in srgb, var(--md-scrim) 16%, transparent);
    color: var(--md-on-surface);
  }

  .multiplayer-shell {
    display: flex;
    flex-direction: column;
    width: var(--shell-width);
    flex: 1 1 auto;
    min-height: 0;
    overflow: hidden;
    border-radius: clamp(28px, 2vw, 38px);
    border: 1px solid color-mix(in srgb, var(--md-on-surface) 12%, transparent);
    background:
            radial-gradient(circle at 8% 0%, color-mix(in srgb, var(--md-primary) 10%, transparent), transparent 34%),
            color-mix(in srgb, var(--md-surface-container-low) 86%, transparent);
    box-shadow:
            0 28px 86px rgba(0, 0, 0, 0.52),
            0 10px 26px rgba(0, 0, 0, 0.3),
            inset 0 1px 0 rgba(255, 255, 255, 0.12);
  }

  .shell-topbar {
    display: flex;
    align-items: center;
    gap: 16px;
    flex: none;
    padding: 18px 22px 18px 28px;
    border-bottom: 1px solid color-mix(in srgb, var(--md-outline-variant) 64%, transparent);
  }

  .topbar-heading {
    display: flex;
    align-items: baseline;
    gap: 10px;
    flex: none;

    h1 {
      font-size: clamp(24px, 1.55vw, 29px);
      font-weight: 600;
      line-height: 1.1;
      letter-spacing: -0.025em;
    }
  }

  .topbar-stats {
    color: var(--md-on-surface-variant);
    font-size: 13px;
    font-weight: 500;
    white-space: nowrap;
  }

  .topbar-actions {
    display: flex;
    align-items: center;
    justify-content: flex-end;
    gap: 8px;
    flex: 1;
    min-width: 0;
  }

  .online-chip {
    display: flex;
    align-items: center;
    height: 44px;
    flex: none;
    padding: 0 14px;
    border-radius: 999px;
    border: 1px solid color-mix(in srgb, var(--md-outline-variant) 72%, transparent);
    background-color: color-mix(in srgb, var(--md-surface-container-high) 62%, transparent);

    :global(.switch-container) {
      gap: 8px;
      min-height: 0;
    }

    :global(.switch-container .name) {
      font-size: 13px;
      font-weight: 500;
      color: var(--md-on-surface-variant);
    }
  }

  .tool-button {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    gap: 8px;
    height: 44px;
    flex: none;
    padding: 0 16px;
    border-radius: 999px;
    border: 1px solid color-mix(in srgb, var(--md-outline-variant) 72%, transparent);
    background-color: color-mix(in srgb, var(--md-surface-container-high) 62%, transparent);
    color: var(--md-on-surface-variant);
    font-family: inherit;
    font-size: 13px;
    font-weight: 600;
    white-space: nowrap;
    cursor: pointer;
    transition:
            background-color 0.22s ease,
            color 0.22s ease,
            border-color 0.22s ease,
            opacity 0.22s ease;

    span:first-child {
      display: flex;
      width: 15px;
      height: 15px;

      svg {
        width: 100%;
        height: 100%;
      }
    }

    &:hover:not(:disabled) {
      background-color: var(--md-surface-container-highest);
      color: var(--md-on-surface);
    }

    &:active:not(:disabled) {
      transform: scale(0.97);
    }

    &:disabled {
      cursor: default;
      opacity: 0.7;
    }

    &.busy .refresh-glyph {
      animation: spin 0.9s linear infinite;
    }

    &.add-server {
      border-color: transparent;
      background-color: var(--md-primary-container);
      color: var(--md-on-primary-container);

      &:hover:not(:disabled) {
        background-color: var(--md-secondary-container);
        color: var(--md-on-secondary-container);
      }
    }
  }

  @keyframes spin {
    to {
      transform: rotate(360deg);
    }
  }

  .search-box {
    position: relative;
    display: flex;
    align-items: center;
    gap: 9px;
    width: clamp(190px, 23vw, 330px);
    height: 44px;
    padding: 0 9px 0 15px;
    border-radius: 999px;
    border: 1px solid color-mix(in srgb, var(--md-outline-variant) 72%, transparent);
    background-color: color-mix(in srgb, var(--md-surface-container-high) 62%, transparent);
    transition: border-color 0.2s ease, box-shadow 0.2s ease, background-color 0.2s ease;

    &:focus-within {
      border-color: var(--md-primary);
      background-color: var(--md-surface-container-high);
      box-shadow: 0 0 0 1px var(--md-primary);
    }

    input {
      flex: 1;
      min-width: 0;
      border: none;
      background: transparent;
      color: var(--md-on-surface);
      font-family: inherit;
      font-size: 14px;
      font-weight: 500;
      outline: none;

      &::placeholder {
        color: var(--md-on-surface-variant);
        opacity: 0.8;
      }
    }

    kbd {
      flex: none;
      padding: 3px 7px;
      border-radius: 8px;
      background-color: color-mix(in srgb, var(--md-on-surface) 8%, transparent);
      color: var(--md-on-surface-variant);
      font-family: inherit;
      font-size: 10.5px;
      font-weight: 600;
      white-space: nowrap;
    }
  }

  .search-icon {
    display: flex;
    width: 17px;
    height: 17px;
    flex: none;
    color: var(--md-on-surface-variant);

    svg {
      width: 100%;
      height: 100%;
    }
  }

  .search-clear {
    display: flex;
    align-items: center;
    justify-content: center;
    width: 26px;
    height: 26px;
    flex: none;
    padding: 0;
    border: none;
    border-radius: 50%;
    background-color: transparent;
    color: var(--md-on-surface-variant);
    cursor: pointer;
    transition: background-color 0.18s ease, color 0.18s ease;

    svg {
      width: 14px;
      height: 14px;
    }

    &:hover {
      background-color: var(--md-state-hover);
      color: var(--md-on-surface);
    }
  }

  .shell-body {
    display: grid;
    grid-template-columns: minmax(0, 1fr) clamp(340px, 28%, 420px);
    flex: 1;
    min-height: 0;
  }

  .list-pane {
    display: flex;
    flex-direction: column;
    min-width: 0;
    min-height: 0;
  }

  .list-scroll {
    display: flex;
    flex-direction: column;
    gap: 6px;
    flex: 1;
    min-height: 0;
    overflow-y: auto;
    padding: 16px 16px 12px;
  }

  .server-row {
    display: flex;
    align-items: center;
    gap: 14px;
    width: 100%;
    padding: 11px 14px;
    border: 1px solid transparent;
    border-radius: 22px;
    background-color: transparent;
    color: var(--md-on-surface);
    font-family: inherit;
    text-align: left;
    cursor: pointer;
    transition:
            background-color 0.2s ease,
            border-color 0.2s ease,
            transform 0.28s var(--ios-ease-out);

    &:hover {
      background-color: var(--md-state-hover);
    }

    &:focus-visible {
      outline: 2px solid var(--md-primary);
      outline-offset: 1px;
    }

    &:active {
      transform: scale(0.995);
    }

    &.selected {
      background-color: color-mix(in srgb, var(--md-primary) 15%, transparent);
      border-color: color-mix(in srgb, var(--md-primary) 56%, transparent);

      .server-name {
        color: var(--md-on-surface);
      }
    }
  }

  .server-icon {
    width: 48px;
    height: 48px;
    flex: none;
    border-radius: 14px;
    object-fit: cover;
    background-color: var(--md-surface-container-highest);
    box-shadow: 0 3px 10px rgba(0, 0, 0, 0.24);
  }

  .server-main {
    display: flex;
    flex-direction: column;
    gap: 3px;
    flex: 1;
    min-width: 0;
  }

  .server-title-line {
    display: flex;
    align-items: center;
    gap: 6px;
    min-width: 0;
  }

  .server-name {
    min-width: 0;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
    color: var(--md-on-surface);
    font-size: 16px;
    font-weight: 600;
    line-height: 1.25;
    letter-spacing: -0.01em;
  }

  .chip {
    flex: none;
    padding: 2px 7px;
    border-radius: 999px;
    background-color: color-mix(in srgb, var(--md-on-surface) 9%, transparent);
    color: var(--md-on-surface-variant);
    font-size: 10.5px;
    font-weight: 700;
    line-height: 1.35;
    letter-spacing: 0.02em;
    white-space: nowrap;

    &.lan {
      background-color: var(--md-secondary-container);
      color: var(--md-on-secondary-container);
    }
  }

  .server-motd {
    display: block;
    min-width: 0;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
    color: var(--md-on-surface-variant);
    font-size: 13.5px;
    line-height: 1.35;
  }

  .muted {
    color: var(--md-on-surface-variant);
    opacity: 0.8;
  }

  .server-meta {
    display: flex;
    align-items: center;
    gap: 16px;
    flex: none;
    padding-left: 6px;
  }

  .meta-block {
    display: flex;
    flex-direction: column;
    align-items: flex-end;
    gap: 3px;
    min-width: 76px;
  }

  .ping-block {
    min-width: 86px;
  }

  .meta-label {
    color: color-mix(in srgb, var(--md-on-surface-variant) 78%, transparent);
    font-size: 10px;
    font-weight: 700;
    letter-spacing: 0.09em;
    text-transform: uppercase;
  }

  .meta-value {
    display: inline-flex;
    align-items: center;
    gap: 6px;
    color: var(--md-on-surface);
    font-size: 13px;
    font-weight: 600;
    font-variant-numeric: tabular-nums;
    white-space: nowrap;
  }

  .ping-dot {
    display: inline-block;
    width: 7px;
    height: 7px;
    flex: none;
    border-radius: 50%;
    background-color: var(--md-outline);

    &.good {
      background-color: var(--success-color);
      box-shadow: 0 0 0 3px color-mix(in srgb, var(--success-color) 18%, transparent);
    }

    &.fair {
      background-color: var(--warning-color);
      box-shadow: 0 0 0 3px color-mix(in srgb, var(--warning-color) 18%, transparent);
    }

    &.poor,
    &.offline {
      background-color: var(--md-error);
      box-shadow: 0 0 0 3px color-mix(in srgb, var(--md-error) 18%, transparent);
    }

    &.pending {
      background-color: var(--warning-color);
      box-shadow: 0 0 0 3px color-mix(in srgb, var(--warning-color) 18%, transparent);
      animation: pulse 1.1s ease-in-out infinite;
    }
  }

  @keyframes pulse {
    50% {
      opacity: 0.35;
    }
  }

  .list-empty {
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    gap: 7px;
    flex: 1;
    min-height: 220px;
    padding: 28px;
    text-align: center;
    color: var(--md-on-surface-variant);

    strong {
      color: var(--md-on-surface);
      font-size: 15px;
      font-weight: 600;
    }

    span:not(.empty-icon) {
      max-width: 300px;
      font-size: 12px;
      line-height: 1.45;
    }
  }

  .empty-icon {
    display: flex;
    align-items: center;
    justify-content: center;
    width: 58px;
    height: 58px;
    margin-bottom: 4px;
    border-radius: 20px;
    background-color: var(--md-secondary-container);
    color: var(--md-on-secondary-container);

    svg {
      width: 27px;
      height: 27px;
    }
  }

  .small-action {
    margin-top: 6px;
    padding: 8px 16px;
    border: none;
    border-radius: 999px;
    background-color: var(--md-primary);
    color: var(--md-on-primary);
    font-family: inherit;
    font-size: 12px;
    font-weight: 700;
    cursor: pointer;
    transition: background-color 0.2s ease, transform 0.2s ease;

    &:hover {
      background-color: var(--accent-hover-color);
    }

    &:active {
      transform: scale(0.96);
    }
  }

  .direct-bar {
    display: flex;
    align-items: center;
    gap: 10px;
    flex: none;
    padding: 12px 16px 14px;
    border-top: 1px solid color-mix(in srgb, var(--md-outline-variant) 58%, transparent);
  }

  .direct-input-wrap {
    display: flex;
    align-items: center;
    gap: 9px;
    flex: 1 1 280px;
    min-width: 0;
    max-width: 440px;
    height: 44px;
    padding: 0 4px 0 15px;
    border-radius: 999px;
    border: 1px solid color-mix(in srgb, var(--md-outline-variant) 72%, transparent);
    background-color: color-mix(in srgb, var(--md-surface-container-high) 62%, transparent);
    transition: border-color 0.2s ease, box-shadow 0.2s ease, background-color 0.2s ease;

    &:focus-within {
      border-color: var(--md-primary);
      background-color: var(--md-surface-container-high);
      box-shadow: 0 0 0 1px var(--md-primary);
    }
  }

  .direct-icon {
    display: flex;
    width: 16px;
    height: 16px;
    flex: none;
    color: var(--md-on-surface-variant);

    svg {
      width: 100%;
      height: 100%;
    }
  }

  .direct-input {
    flex: 1;
    min-width: 0;
    border: none;
    background: transparent;
    color: var(--md-on-surface);
    font-family: inherit;
    font-size: 13.5px;
    font-weight: 500;
    outline: none;

    &::placeholder {
      color: var(--md-on-surface-variant);
      opacity: 0.78;
    }
  }

  .direct-connect {
    height: 34px;
    flex: none;
    padding: 0 16px;
    border: none;
    border-radius: 999px;
    background-color: var(--md-primary);
    color: var(--md-on-primary);
    font-family: inherit;
    font-size: 12.5px;
    font-weight: 700;
    cursor: pointer;
    transition: background-color 0.2s ease, opacity 0.2s ease, transform 0.2s ease;

    &:hover:not(:disabled) {
      background-color: var(--accent-hover-color);
    }

    &:active:not(:disabled) {
      transform: scale(0.95);
    }

    &:disabled {
      cursor: default;
      opacity: 0.36;
    }
  }

  .protocol-group {
    display: flex;
    align-items: center;
    gap: 8px;
    margin-left: auto;
    min-width: 0;
  }

  .protocol-picker {
    position: relative;
    flex: none;
  }

  .select-wrap {
    position: relative;
    display: inline-flex;
    align-items: center;
    gap: 6px;
    height: 42px;
    padding: 0 32px 0 15px;
    border-radius: 999px;
    border: 1px solid color-mix(in srgb, var(--md-outline-variant) 72%, transparent);
    background-color: color-mix(in srgb, var(--md-surface-container-high) 62%, transparent);
    color: var(--md-on-surface);
    font-family: inherit;
    white-space: nowrap;
    cursor: pointer;
    transition: border-color 0.2s ease, background-color 0.2s ease;

    &:not(:disabled):hover,
    &.open {
      background-color: var(--md-surface-container-high);
    }

    &.open {
      border-color: color-mix(in srgb, var(--md-primary) 72%, transparent);
    }

    &:focus-visible {
      outline: 2px solid var(--md-primary);
      outline-offset: 1px;
    }

    &:disabled {
      padding-right: 15px;
      cursor: default;
      opacity: 0.62;
    }
  }

  .select-value {
    display: inline-flex;
    align-items: center;
    gap: 7px;
    color: var(--md-on-surface);
    font-size: 13px;
    font-weight: 600;

    .protocol-icon {
      width: 20px;
      height: 20px;
      border-radius: 4px;
    }
  }

  .protocol-icon {
    width: 24px;
    height: 24px;
    flex: none;
    object-fit: contain;
    image-rendering: pixelated;
    border-radius: 5px;
    filter: drop-shadow(0 1px 1px rgba(0, 0, 0, 0.28));
  }

  .protocol-icon-fallback {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    background-color: color-mix(in srgb, var(--md-on-surface-variant) 16%, transparent);
    color: var(--md-on-surface-variant);

    svg {
      width: 15px;
      height: 15px;
    }
  }

  .select-prefix {
    color: var(--md-on-surface-variant);
    font-size: 12px;
    font-weight: 500;
  }

  .select-chevron {
    position: absolute;
    right: 11px;
    top: 50%;
    display: flex;
    width: 14px;
    height: 14px;
    color: var(--md-on-surface-variant);
    transform: translateY(-50%);
    transition: transform 0.24s var(--ios-ease-out);
    pointer-events: none;

    svg {
      width: 100%;
      height: 100%;
    }
  }

  .select-wrap.open .select-chevron {
    transform: translateY(-50%) rotate(180deg);
  }

  .protocol-menu {
    position: absolute;
    right: 0;
    bottom: calc(100% + 8px);
    z-index: 80;
    display: flex;
    flex-direction: column;
    gap: 2px;
    min-width: 220px;
    max-width: 280px;
    max-height: min(320px, 45vh);
    overflow-y: auto;
    padding: 6px;
    border-radius: 20px;
    border: 1px solid color-mix(in srgb, var(--md-outline-variant) 78%, transparent);
    background-color: var(--md-surface-container-high);
    box-shadow:
            0 18px 42px rgba(0, 0, 0, 0.46),
            0 5px 14px rgba(0, 0, 0, 0.28);
    color: var(--md-on-surface);
  }

  .protocol-option {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 12px;
    width: 100%;
    padding: 10px 12px;
    border: none;
    border-radius: 14px;
    background: transparent;
    color: var(--md-on-surface-variant);
    font-family: inherit;
    font-size: 13.5px;
    font-weight: 500;
    text-align: left;
    white-space: nowrap;
    cursor: pointer;
    transition: background-color 0.15s ease, color 0.15s ease;

    > svg {
      width: 16px;
      height: 16px;
      flex: none;
    }

    &:hover {
      background-color: var(--md-state-hover);
      color: var(--md-on-surface);
    }

    &:focus-visible {
      outline: 2px solid var(--md-primary);
      outline-offset: -2px;
    }

    &.active {
      background-color: var(--md-secondary-container);
      color: var(--md-on-secondary-container);
      font-weight: 600;
    }
  }

  .protocol-option-label {
    display: inline-flex;
    align-items: center;
    gap: 10px;
    min-width: 0;
  }

  .protocol-option-copy {
    display: flex;
    flex-direction: column;
    gap: 1px;
    min-width: 0;
  }

  .protocol-option-hint {
    color: var(--md-on-surface-variant);
    font-size: 10.5px;
    font-weight: 500;
    line-height: 1.25;
    opacity: 0.86;
  }

  .protocol-option.active .protocol-option-hint {
    color: inherit;
    opacity: 0.78;
  }

  .protocol-divider {
    flex: none;
    height: 1px;
    margin: 3px 8px;
    background-color: color-mix(in srgb, var(--md-outline-variant) 55%, transparent);
  }

  .vfp-button {
    height: 42px;
    flex: none;
    padding: 0 15px;
    border-radius: 999px;
    border: none;
    background-color: var(--md-secondary-container);
    color: var(--md-on-secondary-container);
    font-family: inherit;
    font-size: 12.5px;
    font-weight: 600;
    white-space: nowrap;
    cursor: pointer;
    transition: background-color 0.2s ease, color 0.2s ease, transform 0.2s ease;

    &:hover {
      background-color: var(--md-primary-container);
      color: var(--md-on-primary-container);
    }

    &:active {
      transform: scale(0.96);
    }
  }

  .details-pane {
    display: flex;
    flex-direction: column;
    min-width: 0;
    min-height: 0;
    border-left: 1px solid color-mix(in srgb, var(--md-outline-variant) 64%, transparent);
    background-color: color-mix(in srgb, var(--md-surface-container) 42%, transparent);
  }

  .details-scroll {
    display: flex;
    flex-direction: column;
    gap: 14px;
    flex: 1;
    min-height: 0;
    overflow-y: auto;
    padding: 20px 20px 14px;
  }

  .details-hero {
    display: flex;
    align-items: center;
    gap: 12px;
    min-width: 0;
  }

  .details-icon {
    width: 64px;
    height: 64px;
    flex: none;
    border-radius: 20px;
    object-fit: cover;
    background-color: var(--md-surface-container-highest);
    box-shadow: 0 5px 16px rgba(0, 0, 0, 0.28);
  }

  .details-identity {
    display: flex;
    flex-direction: column;
    gap: 3px;
    min-width: 0;
  }

  .details-title {
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
    color: var(--md-on-surface);
    font-size: 21px;
    font-weight: 600;
    line-height: 1.2;
    letter-spacing: -0.02em;
  }

  .details-address {
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
    color: var(--md-on-surface-variant);
    font-size: 12.5px;
    font-weight: 500;
  }

  .join-button {
    width: 100%;
    height: 48px;
    flex: none;
    border: none;
    border-radius: 999px;
    background-color: var(--md-primary);
    color: var(--md-on-primary);
    font-family: inherit;
    font-size: 15px;
    font-weight: 700;
    letter-spacing: 0.01em;
    cursor: pointer;
    box-shadow: 0 8px 20px color-mix(in srgb, var(--md-primary) 26%, transparent);
    transition:
            background-color 0.22s ease,
            box-shadow 0.22s ease,
            transform 0.28s var(--ios-ease-out);

    &:hover {
      background-color: var(--accent-hover-color);
      box-shadow: 0 10px 24px color-mix(in srgb, var(--md-primary) 34%, transparent);
      transform: translateY(-1px);
    }

    &:active {
      transform: scale(0.98);
      transition-duration: 0.12s;
    }
  }

  .info-card {
    overflow: hidden;
    flex: none;
    border-radius: 24px;
    border: 1px solid color-mix(in srgb, var(--md-outline-variant) 66%, transparent);
    background-color: color-mix(in srgb, var(--md-surface-container-high) 66%, transparent);
  }

  .info-row {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 12px;
    padding: 10px 16px;
    border-bottom: 1px solid color-mix(in srgb, var(--md-outline-variant) 42%, transparent);
    font-size: 13px;

    &:last-child {
      border-bottom: none;
    }
  }

  .info-label {
    flex: none;
    color: var(--md-on-surface-variant);
    font-weight: 500;
  }

  .info-value {
    min-width: 0;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
    color: var(--md-on-surface);
    font-weight: 600;
    text-align: right;
    font-variant-numeric: tabular-nums;
  }

  .status-value {
    display: inline-flex;
    align-items: center;
    gap: 6px;
  }

  .motd-card {
    display: flex;
    flex-direction: column;
    gap: 8px;
    flex: none;
    padding: 13px 15px 14px;
    border-radius: 24px;
    border: 1px solid color-mix(in srgb, var(--md-outline-variant) 66%, transparent);
    background-color: color-mix(in srgb, var(--md-surface-container-high) 66%, transparent);
  }

  .section-label {
    color: var(--md-on-surface-variant);
    font-size: 10.5px;
    font-weight: 700;
    letter-spacing: 0.1em;
    text-transform: uppercase;
  }

  .motd-body {
    max-height: 96px;
    overflow-y: auto;
    color: var(--md-on-surface);
    font-size: 14px;
    font-weight: 500;
    line-height: 1.45;
    overflow-wrap: anywhere;
  }

  .client-options {
    display: flex;
    flex-direction: column;
    gap: 8px;
    flex: none;
  }

  .client-card {
    display: flex;
    flex-direction: column;
    gap: 11px;
    padding: 13px 15px;
    border-radius: 24px;
    border: 1px solid color-mix(in srgb, var(--md-outline-variant) 66%, transparent);
    background-color: color-mix(in srgb, var(--md-surface-container-high) 66%, transparent);

    :global(.wrapped-setting) {
      min-width: 0;
      width: 100%;
      padding-top: 9px;
      border-top: 1px solid color-mix(in srgb, var(--md-outline-variant) 46%, transparent);
    }

    :global(.wrapped-setting.has-nested-settings .header) {
      padding: 2px 0;
      border: none;
      border-radius: 0;
      background-color: transparent;
    }

    :global(.wrapped-setting.has-nested-settings .header:hover) {
      background-color: transparent;
    }

    :global(.wrapped-setting .configurable-title) {
      color: var(--md-on-surface);
      font-size: 14px;
      font-weight: 500;
    }

    :global(.wrapped-setting .header img) {
      width: 15px;
      height: 15px;
      opacity: 0.7;
    }

    :global(.wrapped-setting .switch-setting .title) {
      margin-left: 10px;
      font-size: 14px;
      font-weight: 500;
    }

    :global(.wrapped-setting .nested-settings) {
      top: auto;
      bottom: calc(100% + 8px);
      width: 100%;
      max-height: 250px;
      overflow-y: auto;
      padding: 10px 12px;
      border: 1px solid var(--md-outline-variant);
      border-radius: 20px;
      background-color: var(--md-surface-container-high);
      box-shadow: var(--md-elevation-3);
      zoom: 1;
    }
  }

  .server-protocol {
    position: relative;
    padding-top: 9px;
    border-top: 1px solid color-mix(in srgb, var(--md-outline-variant) 46%, transparent);
  }

  .server-protocol-row {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 10px;
  }

  .server-protocol-title {
    color: var(--md-on-surface);
    font-size: 14px;
    font-weight: 500;
  }

  .server-protocol-trigger {
    position: relative;
    display: inline-flex;
    align-items: center;
    height: 34px;
    max-width: 210px;
    padding: 0 30px 0 11px;
    border-radius: 999px;
    border: 1px solid color-mix(in srgb, var(--md-outline-variant) 72%, transparent);
    background-color: color-mix(in srgb, var(--md-surface-container-high) 62%, transparent);
    color: var(--md-on-surface);
    font-family: inherit;
    font-size: 12.5px;
    font-weight: 600;
    white-space: nowrap;
    cursor: pointer;
    transition: border-color 0.2s ease, background-color 0.2s ease;

    &:not(:disabled):hover,
    &.open {
      background-color: var(--md-surface-container-high);
    }

    &.open {
      border-color: color-mix(in srgb, var(--md-primary) 72%, transparent);
    }

    &:focus-visible {
      outline: 2px solid var(--md-primary);
      outline-offset: 1px;
    }

    &:disabled {
      padding-right: 11px;
      cursor: default;
      opacity: 0.62;
    }

    .select-chevron {
      right: 10px;
      width: 13px;
      height: 13px;
    }

    &.open .select-chevron {
      transform: translateY(-50%) rotate(180deg);
    }
  }

  .server-protocol-value {
    display: inline-flex;
    align-items: center;
    gap: 6px;
    min-width: 0;

    > span {
      overflow: hidden;
      text-overflow: ellipsis;
    }

    .protocol-icon {
      width: 18px;
      height: 18px;
      border-radius: 4px;
    }
  }

  .server-protocol-hint {
    display: block;
    margin-top: 6px;
    color: var(--md-on-surface-variant);
    font-size: 11.5px;
    line-height: 1.35;
  }

  .server-protocol-menu {
    z-index: 90;
    min-width: 230px;
    max-width: 270px;
  }

  .details-actions {
    display: flex;
    align-items: center;
    gap: 8px;
    flex: none;
    padding: 12px 16px 14px;
    border-top: 1px solid color-mix(in srgb, var(--md-outline-variant) 58%, transparent);
  }

  .action-btn {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    gap: 6px;
    height: 38px;
    flex: 1;
    padding: 0 10px;
    border-radius: 999px;
    border: 1px solid color-mix(in srgb, var(--md-outline-variant) 72%, transparent);
    background-color: transparent;
    color: var(--md-on-surface-variant);
    font-family: inherit;
    font-size: 12.5px;
    font-weight: 600;
    white-space: nowrap;
    cursor: pointer;
    transition: background-color 0.2s ease, color 0.2s ease, opacity 0.2s ease;

    svg {
      width: 15px;
      height: 15px;
      flex: none;
    }

    &:hover:not(:disabled) {
      background-color: var(--md-surface-container-high);
      color: var(--md-on-surface);
    }

    &:disabled {
      cursor: default;
      opacity: 0.34;
    }

    &.danger:not(:disabled) {
      color: var(--md-error);
    }

    &.danger:hover:not(:disabled) {
      background-color: var(--md-error-container);
      color: var(--md-on-error-container);
    }
  }

  .details-empty {
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    gap: 7px;
    flex: 1;
    padding: 26px;
    text-align: center;
    color: var(--md-on-surface-variant);

    strong {
      color: var(--md-on-surface);
      font-size: 15px;
      font-weight: 600;
    }

    span:not(.empty-icon) {
      max-width: 240px;
      font-size: 12px;
      line-height: 1.45;
    }
  }

  .multiplayer-footer {
    display: grid;
    grid-template-columns: 1fr auto 1fr;
    align-items: center;
    gap: 10px;
    width: var(--shell-width);
    flex: none;
  }

  .footer-left {
    display: flex;
    align-items: center;
    gap: 8px;
    min-width: 0;
  }

  .footer-chip {
    display: inline-flex;
    align-items: center;
    gap: 9px;
    height: 46px;
    flex: none;
    padding: 0 16px 0 4px;
    border-radius: 999px;
    border: 1px solid color-mix(in srgb, var(--md-on-surface) 10%, transparent);
    background-color: color-mix(in srgb, var(--md-surface-container-high) 80%, transparent);
    color: var(--md-on-surface);
    font-family: inherit;
    font-size: 13px;
    font-weight: 600;
    cursor: pointer;
    transition:
            background-color 0.2s ease,
            border-color 0.2s ease,
            transform 0.28s var(--ios-ease-out);

    &:hover {
      background-color: var(--md-surface-container-highest);
      border-color: color-mix(in srgb, var(--md-primary) 28%, transparent);
      transform: translateY(-1px);
    }

    &:active {
      transform: scale(0.97);
    }
  }

  .footer-avatar {
    display: flex;
    align-items: center;
    justify-content: center;
    width: 38px;
    height: 38px;
    flex: none;
    overflow: hidden;
    border-radius: 50%;
    background-color: var(--md-secondary-container);
    color: var(--md-on-secondary-container);
    font-size: 13px;
    font-weight: 700;

    img {
      width: 100%;
      height: 100%;
      object-fit: cover;
    }
  }

  .footer-chip-icon {
    display: flex;
    align-items: center;
    justify-content: center;
    width: 38px;
    height: 38px;
    flex: none;
    border-radius: 50%;
    background-color: color-mix(in srgb, var(--md-on-surface) 8%, transparent);
    color: var(--md-on-surface-variant);

    svg {
      width: 18px;
      height: 18px;
    }

    &.active {
      background-color: var(--md-primary-container);
      color: var(--md-on-primary-container);
    }
  }

  .footer-chip-text {
    display: inline-flex;
    align-items: baseline;
    gap: 6px;
    white-space: nowrap;

    small {
      color: var(--md-on-surface-variant);
      font-size: 11.5px;
      font-weight: 500;

      &.active {
        color: var(--success-color);
      }
    }
  }

  .footer-close {
    display: flex;
    align-items: center;
    justify-content: center;
    width: 46px;
    height: 46px;
    padding: 0;
    border-radius: 50%;
    border: 1px solid color-mix(in srgb, var(--md-on-surface) 10%, transparent);
    background-color: color-mix(in srgb, var(--md-surface-container-high) 80%, transparent);
    color: var(--md-on-surface-variant);
    cursor: pointer;
    transition:
            background-color 0.2s ease,
            color 0.2s ease,
            transform 0.376s var(--ios-bouncy);

    svg {
      width: 19px;
      height: 19px;
    }

    &:hover {
      background-color: var(--md-secondary-container);
      color: var(--md-on-secondary-container);
      transform: rotate(90deg);
    }

    &:active {
      transform: scale(0.9);
      transition-duration: 0.12s;
    }
  }

  .footer-spacer {
    min-width: 0;
  }

  @media (max-width: 1080px) {
    .shell-topbar {
      gap: 10px;
      padding: 14px 16px;
    }

    .topbar-stats {
      display: none;
    }

    .search-box {
      width: clamp(150px, 20vw, 230px);
    }

    .list-scroll {
      padding: 12px;
    }

    .direct-bar {
      flex-wrap: wrap;
      padding: 10px 12px 12px;
    }

    .direct-input-wrap {
      max-width: none;
    }

    .protocol-group {
      margin-left: 0;
    }

    .details-scroll {
      padding: 16px 14px 10px;
    }

    .details-actions {
      flex-wrap: wrap;
      padding: 10px 12px 12px;
    }

    .action-btn {
      min-width: 64px;
    }

    .footer-chip {
      padding-right: 12px;
    }

    .footer-chip-text small {
      display: none;
    }
  }
</style>
