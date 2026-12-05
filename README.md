# GameEdu — frontend preview

This project is temporarily frontend-only while the layouts and templates are being prepared. It runs with Vite and React; API-like actions use browser `localStorage` demo data and do not connect to a server or database.

## Run locally

```sh
npm install
npm run dev
```

Open the local URL printed by Vite. Create or sign in to a demo teacher or student account to preview the corresponding screens. Demo accounts, questions, classes, and rooms are stored only in this browser. Clear the browser's site data to reset the preview.

## Source layout

- `frontend/src/features/arena/` contains the student dashboard and shared live-game screen used by students and teachers.
- `frontend/src/features/teacher/TeacherDashboard.jsx` coordinates the teacher dashboard and its page state.
- `frontend/src/features/teacher/question-bank/QuestionBank.jsx` contains question-bank listing, filtering, and editing UI.
- `frontend/src/features/teacher/game-sessions/GameSessions.jsx` contains active-session listing and game-session setup UI.
- `frontend/src/features/teacher/components/` contains shared teacher UI components.
- `frontend/src/components/sidebars/` contains the student and teacher navigation sidebars.
- `frontend/src/lib/api.js` contains the browser-local preview data and API-like actions.

## Checks

```sh
npm run lint
npm run build
npm run preview
```

The previous SQLite database is preserved locally in `.local-data-backup/` and is not used by the frontend preview.
