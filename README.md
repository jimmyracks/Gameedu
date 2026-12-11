# GameEdu

The web app is a React/Vite client with a browser-local preview and a live API mode. `api/` contains the Express, MySQL, JWT, and Socket.IO service. Teacher data screens use the REST API, and both Speed Clash and Rebut Sawah can be hosted and played through Socket.IO. Teacher/student registration and smartboard pairing-code redemption are implemented.

## Run locally

### Requirements

- Node.js `22.13.0` or newer (required by both packages).
- MySQL 8.0.16+ (or a recent XAMPP MariaDB) running on port `3306`.
- MySQL command-line client available in PowerShell's `PATH` (or use XAMPP Shell).

### Database

Create the local database once:

```powershell
mysql -u root -p -e "CREATE DATABASE gameedu CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;"
```

With XAMPP's default blank root password, press Enter at the password prompt.

### API (terminal 1)

```powershell
Set-Location .\api
if (-not (Test-Path .env)) { Copy-Item .env.example .env }
# Set DB_* to match local MySQL and JWT_SECRET to a random value of 32+ characters.
npm install
npm run migrate
npm run seed
npm run dev
```

The migration creates the schema, and `npm run seed` adds a local demo teacher, class, student, quiz, and question. Use the `SEED_*` values in `.env` to log in. Check the API at `http://localhost:3000/api/health`.

### Web preview (terminal 2, from repository root)

```powershell
if (-not (Test-Path .env)) { Copy-Item .env.example .env }
npm install
npm run dev
```

Open the Vite URL shown in the terminal. Leave `VITE_API_URL` empty and use the demo account buttons for browser-local preview. Set `VITE_API_URL=http://localhost:3000` to use the live API. Teachers sign in with the seeded email and password; students use their class code and NIS. Students must already be on a teacher-managed class roster.

In live mode, teachers create a Speed Clash or Rebut Sawah draft, open it from the session list, share its code or QR, then start the game after students join. Students can join a draft and wait for the teacher to start. Active session state, answers, scores, and Rebut Sawah tile ownership are stored in MySQL and restored when the room is joined again after an API restart.

To try API requests, import `docs/dolan.postman_collection.json` into Postman. Student login uses the seeded class code and NIS; teacher login uses the seeded email and password.

## Source layout

- See [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) for the application flow, API/data boundary, and source folder map.
- API endpoints, setup notes, and event limitations are documented in `docs/API.md` and `docs/EVENTS.md`; the Postman collection is `docs/dolan.postman_collection.json`.
- The editable database diagram is [docs/ERD-DOLAN.drawio](docs/ERD-DOLAN.drawio); it reflects both SQL migrations.
- `frontend/src/layouts/` and `frontend/src/pages/` define the Guru (`/guru/...`) and Arena (`/arena/...`) route groups. The existing feature coordinators still render the current pages.
- `frontend/src/theme/tokens.js` is the source for shared team colors; keep those values aligned with the mobile app and `docs/API.md`.
- `frontend/src/features/arena/` contains the student dashboard and shared live-game screen used by students and teachers.
- `frontend/src/features/arena/components/` contains the student dashboard, live-game view, leaderboard, territory board, and answer-review components.
- `frontend/src/features/teacher/TeacherDashboard.jsx` coordinates the teacher dashboard and its page state.
- `frontend/src/features/teacher/question-bank/` contains question listing and editing UI.
- `frontend/src/features/teacher/game-sessions/` contains session listing and setup UI.
- `frontend/src/features/teacher/components/` contains shared teacher UI components.
- `frontend/src/components/sidebars/` contains the student and teacher navigation sidebars.
- `frontend/src/lib/demoApi.js` contains the browser-local preview data and API-like actions.
- `frontend/src/services/` contains HTTP, teacher/student adapters, and Socket.IO client functions.
- `api/src/` contains the backend routes, MySQL pool, migration runner, role JWT middleware, and Socket.IO handlers.

## Checks

```sh
npm run lint
npm run build
npm run preview
```

The previous SQLite database is preserved locally in `.local-data-backup/` and is not used by the frontend preview.
