# Midway Tracker

A browser-local companion for the Dota 2 Midway of Madness achievements. Track 184 obtainable souvenirs and 31 Puppet King or higher clears. Built with TanStack Start, React, TypeScript, TanStack Query and Vite.

## Development

Use Node.js 24 with Corepack enabled. Run `pnpm install --frozen-lockfile` and `pnpm dev`. Run `pnpm build`, `pnpm check` and `pnpm test` for checks. Use `pnpm preview` to preview the production build locally.

The [Deploy Pages workflow](https://github.com/akshatmittal/d2-mom-tracker/actions/workflows/deploy-pages.yml) runs on pushes to `main` and can also be started manually. It prerenders the app with `VITE_BASE_PATH=/d2-mom-tracker/` and deploys `dist/client`. The repository's Pages source must be GitHub Actions.

## Tracking

- Import a PNG, JPEG or WebP by pasting, dropping or choosing a screenshot. Capture the full 12-column souvenir achievement grid.
- For D5+ clears, crop to just the achievement portrait grid. Include all 31 square minimap icons in the 15-column grid. The scanner matches normalized luminance features and uses the transition from colored to grayscale icons to determine completion. Different artwork, overlays or aspect ratios can cause missed or incorrect matches.
- Review the selected entries before adding. Imports merge with saved progress by default. Enable Replace to correct previous false positives for just the selected achievement. Undo the latest import before making further edits, or toggle individual entries anytime.
- Images are processed in browser workers and discarded. Progress stays in localStorage on this browser and origin. Clearing site data removes it.

## Rankings

The estimate is the probability of at least one uncollected souvenir in a door prize, assuming one independent uniform draw from each of three pools. It is one minus the product of the collected fractions. Actual game weights are unknown. This is neither per-run probability nor a prediction of victory.

Balanced adds 0.25 to the score of uncleared heroes. Hero clears puts all uncleared heroes first. Souvenirs ignores clears. Ties favor more expected new options, then more missing items, then alphabetical order. With no progress all heroes offer new souvenirs.

## Sources

Keep the catalogue and both sprite sheets in sync, as artwork is indexed by position. The two inactive entries Monkey's Paw and Riftshadow Crystal are excluded. [MidwayWiki](https://midwaywiki.com/) provides additional reference information. No live wiki requests are required.

Unofficial fan project. Dota 2, its artwork and trademarks belong to Valve Corporation.
