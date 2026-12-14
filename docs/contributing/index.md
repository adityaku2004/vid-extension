# Contributing

Contributions to **Cine Media Player**—whether bug fixes, subtitle/MKV improvements, cross-browser patches, or documentation updates—are always welcome.

*(This page mirrors the repository's root `CONTRIBUTING.md`.)*

## 1. Fork & Clone

1. Click **Fork** on GitHub to create your personal copy of the repository.
2. Clone your fork locally:

   ```bash
   git clone https://github.com/<your-username>/cine-media-player.git
   cd cine-media-player
   ```

3. Add the upstream remote:

   ```bash
   git remote add upstream https://github.com/<original-owner>/cine-media-player.git
   ```

## 2. Development Setup

Install extension/player dependencies:

```bash
npm install
```

Install isolated documentation site dependencies:

```bash
npm --prefix docs install
```

Run locally:

```bash
npm run dev                  # Player web app at http://localhost:3000
npm --prefix docs run docs:dev   # Documentation site via VitePress
```

## 3. Branch Naming Conventions

Create descriptive branches from `main`:

- `feat/<short-description>` — New capabilities (e.g., `feat/audio-track-switching`)
- `fix/<short-description>` — Bug fixes (e.g., `fix/firefox-popup-focus`)
- `docs/<short-description>` — Documentation & screenshot additions
- `chore/<short-description>` — Build scripts or dependency maintenance

## 4. Commit Guidelines

Use clear, imperative commit messages (Conventional Commits style recommended):

- `feat: add chapter marker navigation`
- `fix: preserve subtitle sync offset across track switches`
- `docs: add real player screenshots`

## 5. Pull Request Process

1. Sync with `main` and resolve any conflicts.
2. Run all checks before opening a PR:
   ```bash
   npm run lint
   npm run build:all
   npx addons-linter release/cine-media-player-v1.0.0.xpi
   npm --prefix docs run docs:build
   ```
3. Ensure zero `innerHTML` regressions and maintain Firefox MV2 + Chromium MV3 compatibility.
4. Open a Pull Request summarizing the change, rationale, and tested browsers.

## 6. Bug Reporting Guidelines

Include:
- Browser name/version and OS
- Extension version (`1.0.0`) and install method (`AMO`, `about:debugging`, `.xpi`, or unpacked)
- Clear reproduction steps
- Relevant logs from `about:debugging` → **Inspect** or DevTools Console
- MKV codec info (if media-related)

## 7. Feature Request Guidelines

Explain the problem you want to solve, the target component (Player UI, MKV/Subtitle engine, Audio pipeline, or WebExtension shell), and ensure the proposal aligns with local-first privacy (`data_collection_permissions: ["none"]`) and browser security standards.
