# Poke'Catch battle simulator

Static win-rate simulator for [Poke'Catch](https://pokecatch-online.app). Build a party, pick a battle mode, and run Monte Carlo battles to estimate win or clear rate, a 95% interval, average turns, and damage. My Box imports a read-only bookmarklet export, and Team Builder searches that box for the current battle.

The battle engine and numbers are unchanged from the original simulator. Base data is from game **v0.6.342**, with updates applied from live game **v0.6.41**.

## Local development

```bash
npm install
npm run dev
```

The production build is served under `/pokecatch-battle-sim/`:

```bash
npm run build
npm run preview
```

## GitHub Pages

The site is published at [https://ieatrawfood.github.io/pokecatch-battle-sim/](https://ieatrawfood.github.io/pokecatch-battle-sim/).

To enable hosting: **Settings → Pages → Build and deployment → Source: GitHub Actions**. After that, pushes to `main` run the Pages workflow.
