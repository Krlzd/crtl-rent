# React + Vite

This template provides a minimal setup to get React working in Vite with HMR and some Oxlint rules.

Currently, two official plugins are available:

- [@vitejs/plugin-react](https://github.com/vitejs/vite-plugin-react/blob/main/packages/plugin-react) uses [Oxc](https://oxc.rs)
- [@vitejs/plugin-react-swc](https://github.com/vitejs/vite-plugin-react/blob/main/packages/plugin-react-swc) uses [SWC](https://swc.rs/)

## React Compiler

The React Compiler is not enabled on this template because of its impact on dev & build performances. To add it, see [this documentation](https://react.dev/learn/react-compiler/installation).

## Expanding the Oxlint configuration

If you are developing a production application, we recommend using TypeScript with type-aware lint rules enabled. Check out the [TS template](https://github.com/vitejs/vite/tree/main/packages/create-vite/template-react-ts) for information on how to integrate TypeScript and Oxlint's TypeScript related rules in your project.
# CTRL + RENT

A static React/Vite prototype for a campus equipment rental marketplace. It includes a catalog, item detail pages, simulated booking flow, listing form, and student dashboard.

## Run locally

```bash
npm install
npm run dev
```

## Production build

```bash
npm run build
npm run preview
```

## GitHub Pages

The project uses `HashRouter`, so routes remain compatible with GitHub Pages subdirectory hosting.

1. Set the `base` value in `vite.config.js` to the repository path when needed, for example `base: '/ctrl-rent/'`.
2. Push the project to GitHub.
3. In **Settings → Pages**, choose **GitHub Actions** as the deployment source.
4. Run the included workflow or push to `main`.

The site is frontend-only. Listing and reservation records use `localStorage` and reset when browser storage is cleared.
