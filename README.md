# MaterialBounce — LiquidBounce Theme

A dark Material 3 / Material You inspired theme for [LiquidBounce](https://liquidbounce.net), built with [Svelte](https://svelte.dev/) and Vite.

- **Theme ID:** `materialbounce` (`public/metadata.json`)
- **Palette:** dark M3 surfaces derived from the client's accent and tint colors (`src/colors.scss`)
- **Font:** Inter, with tonal surfaces, large rounded corners and subtle elevation
- **Main menu:** animated GLSL background (`public/backgrounds/background.frag`, with `public/backgrounds/background.png` as fallback), clock and date, bottom dock and Material cards
- **ClickGUI:** category rail, responsive 3-column module grid, module settings sheet, bottom navigation between Click GUI, Settings and Marketplace
- **Pages:** Marketplace browser (Themes / Add-ons / Scripts, search, sorting, pagination, install/apply actions) and global ClickGUI settings as native Material You pages
- **HUD:** all original HUD components preserved, rendered with the Material You color tokens

---

## Project Structure

```
public/
  metadata.json          Theme metadata, screens, components and colors
  backgrounds/           Animated background shader and PNG fallback
src/
  colors.scss            Material 3 color tokens and legacy variable mapping
  app.scss               Global base styles
  routes/
    menu/                Title screen, multiplayer/singleplayer, alt manager, proxy manager
    clickgui/            ClickGUI, Marketplace, global settings, setting controls
    hud/                 HUD elements
  integration/           REST/WS client, types and persistent storage
```

To customize the look, start with `src/colors.scss` (color tokens) and `src/app.scss` (base styles). Theme metadata such as name, authors, screens and components lives in `public/metadata.json`.

---

## Development

### Prerequisites

- Node.js (latest LTS or stable release recommended)

### Setup

1. **Install dependencies**

    ```bash
    npm install
    ```

2. **Launch LiquidBounce**

   Start the LiquidBounce client before running the development server.

3. **Start the development server**

    ```bash
    npm run dev
    ```

4. **Set the theme in the client**

   Use the live development URL provided by the dev server (for example, http://localhost:5173/):

    ```bash
    .client theme set <live-url>
    ```

5. **Open the theme in a browser**

   Run the following command in the client and select the UI you want to open in your system browser:

    ```bash
    .client integration menu
    ```

### Checks and Production Build

```bash
npm run check
npm run build
```

The production build is written to `dist/`.

1. Copy the `dist` directory into your LiquidBounce themes directory (open it with `.client theme browse`)
2. Apply it with:

    ```bash
    .client theme set <theme-directory-name>
    ```

The theme can also be installed, updated and applied from the LiquidBounce Marketplace.

---

## Marketplace Publishing

1. **Generate an API token** in your account settings at https://liquidbounce.net/account
2. **Obtain the marketplace item ID** from your item page at https://liquidbounce.net/marketplace
3. **Configure the repository**
   - Add `API_TOKEN` as a repository secret under Settings → Secrets and variables → Actions
   - Update `MARKETPLACE_ITEM_ID` and `ZIP_NAME` in `.github/workflows/build.yml`
4. **Enable publishing** by uncommenting the GitHub release and marketplace upload steps in `.github/workflows/build.yml`

Once configured, the workflow builds and publishes the theme automatically when triggered.
