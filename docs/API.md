# GameEdu API

> Status: MySQL schema, teacher/mobile REST routes, JWT authentication, and Socket.IO handlers for Speed Clash and Rebut Sawah are implemented. Automated tests cover API basics and territory-state helpers; they do not exercise a complete Rebut Sawah session against MySQL and Socket.IO.

## Consumers

- Web client: `frontend/`
- Student mobile client: separate repository

Both clients will use the same deployed API. The mobile app must not connect directly to MySQL.

## Shared team colors

The web and mobile clients share these team colors. Keep the values stable across clients; the web source of truth is `frontend/src/theme/tokens.js`.

| Key | Team | Background | Foreground |
| --- | --- | --- | --- |
| A | Komering | `#A5B4FC` | `#1E1B4B` |
| B | Ogan | `#FDBA74` | `#431407` |
| C | Lematang | `#5EEAD4` | `#042F2E` |
| D | Musi | `#F9A8D4` | `#500724` |

## Health endpoint

### `GET /api/health`

- Purpose: confirm that the API process is responding.
- Authentication: none.
- Success response (`200`):

```json
{
  "data": {
    "status": "ok"
  },
  "pesan": "API GameEdu aktif."
}
```

## REST endpoint catalog

All paths below are prefixed with `/api`. 🔒 means a teacher JWT is required.

| Method | Path | Access | Purpose |
| --- | --- | --- | --- |
| `POST` | `/api/auth/register` | Public | Register a teacher (or student via `kodeKelas` & `nis`) |
| `POST` | `/api/auth/login` | Public | Teacher login; returns an access token |
| `GET` | `/api/auth/me` | Teacher or student JWT | Get the authenticated profile |
| `POST` | `/api/auth/logout` | Teacher or student JWT | Stateless logout acknowledgment |
| `GET` | `/api/auth/pairing` | 🔒 | List the teacher's smartboard pairing records |
| `POST` | `/api/auth/pairing` | 🔒 | Create a smartboard pairing code |
| `POST` | `/api/auth/pairing/redeem` | Public | Redeem a 6-digit smartboard pairing code for a host token |
| `DELETE` | `/api/auth/pairing/:id` | 🔒 | Remove a smartboard pairing record |
| `GET` | `/api/kuis` | 🔒 | List the teacher's quizzes |
| `POST` | `/api/kuis` | 🔒 | Create a quiz |
| `GET` | `/api/kuis/:id` | 🔒 | Get quiz details and all questions |
| `PUT` | `/api/kuis/:id` | 🔒 | Update a quiz |
| `DELETE` | `/api/kuis/:id` | 🔒 | Delete a quiz |
| `POST` | `/api/soal` | 🔒 | Add a question to a quiz |
| `PUT` | `/api/soal/:id` | 🔒 | Update a question |
| `DELETE` | `/api/soal/:id` | 🔒 | Delete a question |
| `GET` | `/api/kelas` | 🔒 | List the teacher's classes |
| `POST` | `/api/kelas` | 🔒 | Create a class and generate its join code |
| `PUT` | `/api/kelas/:id` | 🔒 | Update a class |
| `DELETE` | `/api/kelas/:id` | 🔒 | Delete a class |
| `GET` | `/api/kelas/:id/siswa` | 🔒 | List students in a class |
| `POST` | `/api/kelas/:id/siswa` | 🔒 | Add a student to a class |
| `PUT` | `/api/siswa/:id` | 🔒 | Update a student |
| `DELETE` | `/api/siswa/:id` | 🔒 | Delete a student |
| `GET` | `/api/sesi?status=` | 🔒 | List sessions, optionally filtered by status |
| `POST` | `/api/sesi` | 🔒 | Create a session and return `kodeRoom` |
| `PUT` | `/api/sesi/:id` | 🔒 | Update a session |
| `DELETE` | `/api/sesi/:id` | 🔒 | Delete a session |
| `GET` | `/api/laporan/kelas/:id` | 🔒 | Get a class report grouped by Bloom level |

Teacher registration is available through `/api/auth/register`. Students can register through `/api/mobile/daftar` or `/api/auth/register`, and smartboard pairing codes can be redeemed through `/api/auth/pairing/redeem`.

### Migration

From `api/`, configure database settings in `.env`, run `npm run migrate`, then `npm run seed` to create local demo records. Applied migration filenames are recorded in `schema_migrations`, and migrations run in filename order. Seed credentials are controlled by `SEED_*` values in `.env`; do not use them outside local development.

## Student mobile endpoint catalog

All paths are prefixed with `/api/mobile`. 🔑 means a student JWT is required.

| Method | Path | Access | Purpose |
| --- | --- | --- | --- |
| `POST` | `/api/mobile/daftar` | Public | Self-register a student into a class with `kodeKelas`, `nis`, and `nama` |
| `POST` | `/api/mobile/masuk` | Public | Sign in with class code and NIS; return a student token |
| `GET` | `/api/mobile/beranda` | 🔑 | Active class sessions, statistics, and recent practice |
| `POST` | `/api/mobile/sesi/gabung` | 🔑 | Join a game session using `kodeRoom` |
| `GET` | `/api/mobile/latihan` | 🔑 | List practice quizzes available to the student's class |
| `POST` | `/api/mobile/latihan/:kuisId/mulai` | 🔑 | Start a practice attempt |
| `POST` | `/api/mobile/latihan/percobaan/:id/jawab` | 🔑 | Submit one answer and confidence level |
| `GET` | `/api/mobile/latihan/percobaan/:id/hasil` | 🔑 | Get score, Bloom-level accuracy, and missed questions |
| `GET` | `/api/mobile/peringkat?periode=minggu` | 🔑 | Get student and team rankings for the class |

### `POST /api/mobile/masuk`

Authentication: none.

Request:

```json
{
  "kodeKelas": "KLS-7Q2",
  "nis": "20261040"
}
```

Success (`200`):

```json
{
  "data": {
    "token": "<token-siswa>",
    "siswa": {
      "id": 41,
      "nama": "Rara Anggraini",
      "kelas": "XI IPA 2",
      "tim": "A"
    }
  },
  "pesan": "Berhasil masuk"
}
```

Failure (`404`):

```json
{
  "data": null,
  "pesan": "Kode kelas atau NIS tidak ditemukan"
}
```

Students must already exist in a teacher-managed class roster. Migration, local MySQL-backed routes, student practice, and Speed Clash events were smoke-tested against XAMPP MariaDB.

## Web client configuration

- Set `VITE_API_URL` to the API origin to enable HTTP requests.
- Leave it empty to use the local preview adapter backed by `localStorage`.
- Configured requests send `Accept: application/json`, JSON content type for request bodies, and `Authorization: Bearer <JWT>` when a token is saved.
- The client unwraps the shared `data` response envelope. A `401` clears the saved token and is surfaced to the caller.
- Teacher login returns `accessToken`; student login returns `token`.
- Teacher question, class, session, and report screens use the REST paths in this document when `VITE_API_URL` is set. New questions are stored in a ready quiz for their subject and chapter.
- The web client creates a Speed Clash draft through REST, joins as the teacher host through Socket.IO, and sends start, reveal, and next-question events. Students join through `/api/mobile/sesi/gabung`, then join the same Socket.IO room. Students may join a draft and wait until the teacher starts it.
- The web student dashboard reads `/api/mobile/beranda` and `/api/mobile/peringkat`; its displayed history currently contains practice attempts, not completed live-game history.
- Rebut Sawah is available in live mode. Each correct answer claims the selected tile and adds its value to the student's score; an incorrect answer marks the tile neutral. The turn advances to the next student, and the game ends when all 25 tiles are filled.
- Active session state is persisted in `sesi_state`, and Rebut Sawah tile ownership is persisted in `petak_sawah`. Rejoining a room reloads the saved state after an API restart.

### Phone and CORS testing

- On a phone using the same Wi-Fi, set the mobile API base URL to `http://<laptop-LAN-IPv4>:3000`, not `localhost`; allow inbound port `3000` through the laptop firewall.
- Native mobile requests generally do not send a browser `Origin`. Browser-based clients must have their exact origin included in the API's comma-separated `WEB_ORIGINS`, for example `http://192.168.1.10:5173`.
- For shared testing, use the instructor-provided staging URL. Do not expose a development API to public networks.

## Implementation checklist

- [x] Local base URL: `http://localhost:3000`
- [x] Protected routes use `Authorization: Bearer <JWT>` with role-specific middleware.
- [x] Teacher and student login issue JWTs.
- [x] Teacher, mobile, and shared response-envelope handlers are implemented.
- [x] Endpoint paths, access rules, and validation are implemented.
- [x] Migration file and runner are present.
- [x] Local demo seed command provisions teacher, class, student, quiz, and question records.
- [x] Run migrations and smoke-test database-backed routes against local XAMPP MariaDB.
- [x] Align student Speed Clash and Rebut Sawah gameplay with the implemented REST and Socket.IO contracts.
- [x] Connect the teacher web host controls to Speed Clash and Rebut Sawah Socket.IO events.
- [x] Implement teacher registration, student registration, and pairing-code redemption.
- [x] Implement Rebut Sawah realtime rules.
- [x] Shared response envelope: `{ "data": ..., "pesan": "..." }`
- [x] CORS allow-list configurable via `WEB_ORIGINS` and covered by a LAN-origin test
- [x] Postman requests in `docs/dolan.postman_collection.json`

## Creating a question

`POST /api/soal` is implemented in `api/src/routes/teacher.routes.js` and mounted through `api/src/routes/index.js`. It authenticates the teacher, validates question fields and exactly one correct option, then stores the question and options transactionally. Core local database smoke tests cover teacher quiz reads and session creation, student practice, and Speed Clash; question creation does not yet have a dedicated database integration test.

Example request:

```http
POST /api/soal
Authorization: Bearer <token-guru>
Content-Type: application/json
```

```json
{
  "kuisId": 12,
  "teks": "Berapakah hasil 8 × 7?",
  "opsi": [
    { "teks": "54", "kunci": false },
    { "teks": "56", "kunci": true }
  ]
}
```

Success response:

```json
{
  "data": { "id": 12, "teks": "Berapakah hasil 8 × 7?" },
  "pesan": "Soal tersimpan"
}
```

Validation response (`400`):

```json
{
  "data": null,
  "pesan": "Harus ada tepat satu kunci jawaban."
}
```

## Error responses

All API errors use the same envelope and an appropriate HTTP status:

```json
{
  "data": null,
  "pesan": "Harus ada tepat satu kunci jawaban."
}
```

REST handlers use this envelope for domain validation, missing routes, invalid JSON, and authentication failures. Socket acknowledgments include the same `data` and `pesan` fields plus a numeric `status`.

