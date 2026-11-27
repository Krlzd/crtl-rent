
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
