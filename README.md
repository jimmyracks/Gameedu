# GameEdu — frontend preview

This project is temporarily frontend-only while the layouts and templates are being prepared. It runs with Vite and React; API-like actions use browser `localStorage` demo data and do not connect to a server or database.

## Run locally

```sh
npm install
npm run dev
```

Open the local URL printed by Vite. Create or sign in to a demo teacher or student account to preview the corresponding screens. Demo accounts, questions, classes, and rooms are stored only in this browser. Clear the browser's site data to reset the preview.

## Checks

```sh
npm run lint
npm run build
npm run preview
```

The previous SQLite database is preserved locally in `.local-data-backup/` and is not used by the frontend preview.
