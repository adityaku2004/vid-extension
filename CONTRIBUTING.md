# Contributing to Cine Media Player

Thank you for your interest in contributing to **Cine Media Player**! Contributions covering bug fixes, codec/subtitle improvements, extension compatibility updates, and documentation are welcome.

## 1. Fork & Clone the Repository

1. Click **Fork** on GitHub to create a copy of the repository under your account.
2. Clone your fork locally and move into the project directory:

   ```bash
   git clone https://github.com/<your-username>/cine-media-player.git
   cd cine-media-player
   ```

3. Add the upstream remote so you can keep your fork synced:

   ```bash
   git remote add upstream https://github.com/<original-owner>/cine-media-player.git
   ```

## 2. Set Up the Development Environment

- **Node.js**: v18.0.0 or newer (v20/v22 LTS recommended)
- **npm**: v9.0.0 or newer

Install dependencies for the extension and web player:

```bash
npm install
```

If you are editing the documentation website inside `docs/`, also install the isolated docs dependencies:

```bash
npm --prefix docs install
```

### Useful Local Commands

```bash
# Run web player on http://localhost:3000
npm run dev

# Type-check TypeScript source
npm run lint

# Build Firefox MV2 extension + .xpi package
npm run build:xpi

# Build Chrome MV3 + Firefox MV2 + .xpi
npm run build:all

# Run Mozilla AMO linter against the generated XPI
npx addons-linter release/cine-media-player-v1.1.0.xpi

# Run VitePress documentation server locally
npm --prefix docs run docs:dev
```

## 3. Branch Naming Conventions

Always create a dedicated branch from an up-to-date `main` branch:

- `feat/<short-description>` — New playback, subtitle, audio, or extension features (e.g., `feat/ass-karaoke-styling`)
- `fix/<short-description>` — Bug fixes or browser compatibility patches (e.g., `fix/mkv-hevc-detection`)
- `docs/<short-description>` — Documentation pages, README, or screenshots (e.g., `docs/add-player-screenshots`)
- `chore/<short-description>` — Build scripts, dependency bumps, or CI updates (e.g., `chore/update-vitepress`)

Example:

```bash
git checkout -b feat/my-improvement
```

## 4. Commit Guidelines

Write clear, concise, imperative commit messages (Conventional Commits style is encouraged):

- `feat: add support for WebVTT region tags`
- `fix: preserve audio boost gain when unmuting`
- `docs: add real screenshots for subtitle menu`
- `chore: update GitHub Pages workflow base path`

Keep unrelated changes out of the same commit.

## 5. Code & Security Standards

- **Zero Telemetry**: Never add analytics, tracking beacons, or external data collection (`data_collection_permissions` must remain accurate).
- **Safe DOM Manipulation**: Never assign untrusted or dynamic strings to `innerHTML`, `outerHTML`, or `dangerouslySetInnerHTML` (especially in `src/extension/content/content.ts`, which must pass `addons-linter`).
- **Cross-Browser Parity**: Preserve compatibility across Firefox MV2 (`browser.*`), Chromium MV3 (`chrome.*`), and standalone web builds (`window` fallbacks).
- **Do Not Commit Generated Artifacts**: Avoid committing `dist/`, `dist-chrome/`, `dist-firefox/`, `docs/.vitepress/dist/`, or `node_modules/`.

## 6. Pull Request Process

1. Rebase or merge the latest `main` branch into your feature branch.
2. Run verification checks before pushing:
   ```bash
   npm run lint
   npm run build:all
   npx addons-linter release/cine-media-player-v1.1.0.xpi
   ```
   If you modified `docs/`, also run:
   ```bash
   npm --prefix docs run docs:build
   ```
3. Push your branch to your fork and open a Pull Request against `main`.
4. Describe **what changed**, **why**, and **how you tested it** (Firefox version, Chromium version, test media formats).

## 7. Bug Reporting Guidelines

When opening a bug report, please include:
- **Browser & Version** (e.g., Firefox 133.0, Firefox Developer Edition, Chrome 131)
- **Operating System** (Windows, macOS, Linux)
- **Extension Version & Install Type** (AMO, `about:debugging`, `.xpi`, or unpacked `dist-chrome/`)
- **Reproduction Steps** and expected vs. actual behavior
- **Console Logs** from `about:debugging` → **Inspect** or browser DevTools (`F12`)
- **Codec Details** from the in-player **MKV Stream & Codec Diagnostic** modal if media-specific

## 8. Feature Request Guidelines

Before proposing a new feature:
1. Check existing documentation and open issues to avoid duplicates.
2. Explain the use case, whether it targets the player UI, MKV/subtitle parser, audio pipeline, or extension popup/background.
3. Keep browser extension security boundaries in mind (no DRM circumvention, zero external servers).

By contributing to this repository, you agree that your contributions will be licensed under the **MIT License** (`LICENSE`).
