# Installation Guide

Cine Media Player runs on **Mozilla Firefox** (Manifest V2), **Chromium browsers** (Chrome, Edge, Brave, Opera, Arc via Manifest V3), or directly as a **local web app** (`npm run dev`).

## Option 1: Install from Mozilla Add-ons (AMO)

Once published and signed on Mozilla Add-ons:

1. Open **Mozilla Firefox** (version `109.0` or newer, matching `strict_min_version` in `src/extension/manifest.firefox.json`).
2. Visit the official **Cine Media Player** listing on `addons.mozilla.org`.
3. Click **Add to Firefox**.
4. Review the requested permissions (`storage`, `contextMenus`, `activeTab`) and confirm **Add**.
5. Pin **Cine Media Player** to the Firefox toolbar from the **Extensions** puzzle button for one-click access to **Open Player** and **Continue Watching**.

::: tip Note on Repository Distribution
This repository contains the full extension source code, AMO-compliant Firefox manifest (`data_collection_permissions: ["none"]`), and `.xpi` packager (`npm run build:xpi`). If you do not yet have an AMO listing URL, use **Option 2** or **Option 3** below to build and test locally.
:::

---

## Option 2: Temporary Developer Installation (`about:debugging`)

The fastest way to test the Firefox extension locally with zero signing requirements:

1. **Install dependencies and build the Firefox unpacked bundle** from the repository root:

   ```bash
   npm install
   npm run build:firefox
   ```

   This compiles React 19 UI assets into `dist-firefox/` along with `background.js`, `content.js`, `manifest.json`, and validated PNG icons (`16x16`, `48x48`, `128x128`).

2. Open Firefox and navigate to:

   ```text
   about:debugging#/runtime/this-firefox
   ```

3. Click **Load Temporary Add-on...**.
4. Browse to your project folder and select **`dist-firefox/manifest.json`** (or **`release/cine-media-player-v1.0.0.xpi`** if already packaged).
5. The **Cine Media Player** icon now appears in the Firefox toolbar. Click **Inspect** on `about:debugging` to view background/content logs, or **Reload** after rebuilding.

::: info Persistence
Temporary add-ons remain installed until you close Firefox.
:::

---

## Option 3: Build and Install a Packaged `.xpi` File

### Step 1: Package the `.xpi` Archive

Run the build and XPI packaging script from the repository root:

```bash
npm run build:xpi
```

This executes `scripts/build-extension.js firefox` (forcing `NODE_ENV=production`) followed by `scripts/package-xpi.js`, generating:

```text
release/cine-media-player-v1.0.0.xpi
```

### Step 2: Validate Before Installing (Optional)

Run Mozilla's official validator against the `.xpi` archive:

```bash
npx addons-linter release/cine-media-player-v1.0.0.xpi
```

### Step 3: Install the `.xpi` in Firefox

Standard release builds of Firefox require Mozilla signatures for permanent `.xpi` installation. To install an **unsigned** `.xpi` permanently for testing, use **Firefox Developer Edition** or **Firefox Nightly**:

1. Open `about:config` in Firefox Developer Edition / Nightly and accept the warning prompt.
2. Search for `xpinstall.signatures.required` and set it to **`false`**.
3. Open `about:addons` (<kbd>Ctrl</kbd>+<kbd>Shift</kbd>+<kbd>A</kbd>).
4. Click the gear icon (**Tools for all add-ons**) and choose **Install Add-on From File...**.
5. Select `release/cine-media-player-v1.0.0.xpi` and click **Add**.

For automated disposable browser profile testing from the CLI, you can also run:

```bash
npm run build:firefox
npx web-ext run --source-dir dist-firefox
```

---

## Option 4: Install on Chromium (Chrome / Edge / Brave / Opera / Arc)

1. Build the Chromium Manifest V3 package:

   ```bash
   npm run build:chrome
   ```

2. Open your browser extensions page (`chrome://extensions`, `edge://extensions`, or `brave://extensions`).
3. Enable **Developer mode** (top-right toggle).
4. Click **Load unpacked** and select the **`dist-chrome/`** directory.

---

## Updating the Extension

- **From Mozilla Add-ons (AMO)**: Firefox updates signed extensions automatically in the background, or manually via `about:addons` → Gear icon → **Check for Updates**.
- **From Source (`about:debugging`)**: Run `npm run build:firefox` and click **Reload** next to Cine Media Player on `about:debugging#/runtime/this-firefox`.
- **From Chromium Unpacked**: Run `npm run build:chrome` and click the **Reload** icon on the extension card in `chrome://extensions`.

---

## Uninstalling the Extension

1. Open `about:addons` in Firefox (or `chrome://extensions` in Chromium).
2. Locate **Cine Media Player - VLC-Like Video Player**.
3. Click the three-dot menu (`...`) and select **Remove**.
4. Confirm **Remove** to delete the extension and its locally stored `browser.storage.local` and `IndexedDB` (`CineMediaPlayerDB`) extension origin data.
