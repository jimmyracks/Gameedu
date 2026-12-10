# GameEdu architecture

## Current implementation

The web app is a React application built with Vite. `frontend/src/services/api.js` sends requests to `VITE_API_URL` when configured; without it, the client delegates to `frontend/src/lib/demoApi.js`, which stores preview data in `localStorage`. `frontend/src/services/teacherApi.js` maps teacher workflows to the REST contract and keeps preview requests on the local adapter. The Express API under `api/` includes teacher/mobile REST routes, JWT auth, MySQL migrations, and Speed Clash Socket.IO handlers. The migration and core teacher, student practice, and realtime flows have been verified against local XAMPP MariaDB. Teacher CRUD screens use the REST API when configured. The web client hosts and plays Speed Clash through Socket.IO; Rebut Sawah remains preview-only.

```mermaid
flowchart TD
    HTML[index.html] --> MAIN[frontend/src/main.jsx]
    MAIN --> APP[App.jsx]
    APP --> AUTH[features/auth/AuthPage.jsx]
    APP --> TEACHER[features/teacher/TeacherDashboard.jsx]
    APP --> ARENA[features/arena/ArenaDashboard.jsx]
    AUTH --> CLIENT[frontend/src/services/api.js]
    TEACHER --> CLIENT
    ARENA --> CLIENT
    CLIENT -->|VITE_API_URL set| API[api/src Express + Socket.IO]
    CLIENT -->|preview mode| DEMO[frontend/src/lib/demoApi.js]
    DEMO --> STORAGE[(Browser localStorage)]
    API --> REST["Teacher/mobile REST + Speed Clash"]
    API --> DB[(MySQL)]
```

### Visual direction

The sign-in screen establishes GameEdu's green identity. Teacher screens keep a light, low-distraction workspace with green navigation and primary actions; sunflower yellow marks selected game actions. Student and smartboard screens retain a deep green background to keep the live room visually distinct. Quiz-team colors remain separate because they identify game ownership and answers. The dashboard game tiles stay as small illustrations of the quiz activity shown on the page.

Design read: classroom workflow for teachers and students, with a warm, game-focused visual language; ENERGY 2 / RHYTHM 2 / MOTION 1.

`App.jsx` checks the saved session and mounts the matching route group. Guru routes use `/guru/...`; classroom and student Arena routes use `/arena/...`. `layouts/GuruLayout.jsx` and `layouts/ArenaLayout.jsx` are the route boundaries, while route entry pages reuse the existing feature coordinators. Teacher and student page state remains in those coordinators during this incremental migration. Keep HTTP behavior in `services/api.js` and browser-local behavior in `lib/demoApi.js`, not inside page components.

Implemented web route paths:

- Guru: `/guru/beranda`, `/guru/bank-soal`, `/guru/soal/tambah`, `/guru/soal/:questionId/edit`, `/guru/sesi`, `/guru/sesi/buat`, `/guru/kelas`, `/guru/laporan`, `/guru/pengaturan`.
- Arena pairing and dashboard: `/arena` (existing room-code flow), `/arena/beranda`, `/arena/game`, `/arena/progress`, `/arena/arena`, `/arena/riwayat`.
- Live game: `/arena/speed/:kodeRoom` and `/arena/sawah/:kodeRoom`.

All paths are protected by the saved session. The Arena root supports room-code entry. A teacher can display a QR invitation; a student camera opens its URL, and a valid six-digit code is joined after student sign-in. The web app does not open the camera itself. Sign-in remains the shared `AuthPage`. Individual Guru screens and the dedicated Arena pairing design will be split into their own components when their designs and behavior are supplied.

## Target architecture

Keep the web application and API in this repository, with the mobile app in its existing separate repository. The API is one independently deployable service shared by both clients. This keeps changes to web and API together without coupling the mobile app's release cycle to either one.

```mermaid
flowchart LR
    subgraph WEB_REPO["GameEdu web repository"]
        TEACHER["Web: teacher dashboard"]
        STUDENT["Web: student arena and smartboard"]
        API["API: Express"]
        DB[("MySQL")]
        SOCKET["Socket.IO"]
        TEACHER -->|"REST: manage questions, classes, reports, sessions"| API
        STUDENT -->|"REST: load and save application data"| API
        STUDENT <-->|"Socket.IO: live game events"| SOCKET
        API --> DB
        API <--> SOCKET
    end

    subgraph MOBILE_REPO["Separate mobile repository"]
        MOBILE["Student mobile app"]
    end

    MOBILE -->|"REST: load and save application data"| API
    MOBILE <-->|"Socket.IO: live game events"| SOCKET
```

### Recommended code layout

Keep the existing `frontend/` name to avoid a disruptive rename. The API is a sibling package:

```text
Gameedu/
  frontend/                       Existing React + Vite web client
    src/
      components/
      features/
      layouts/                     Guru and Arena route boundaries
      pages/
        guru/                      Guru route entry points
        arena/                     Arena dashboard and game entry points
      theme/
        tokens.js                  Shared team colors, mirrored in docs/API.md
      lib/
        demoApi.js                   Browser-local preview API and data
        api.js                       Compatibility re-export for the API client
      services/
        api.js                       Configured HTTP client and preview switch
        socket.js                    Authenticated Socket.IO connection
  api/                            Express + Socket.IO service
    src/
      app.js                      Express middleware and HTTP route mounting
      index.js                    HTTP startup and Socket.IO wiring
      config/                     Environment and database configuration
      middleware/
        authGuru.js                Verify teacher JWT and role
        authSiswa.js               Verify student JWT and role
        errorHandler.js            Shared { data, pesan } error response
      controllers/
        mobile/
          practice.controller.js    HTTP request/response for practice
      services/
        mobile/
          practice.service.js       Practice rules and attempt lifecycle
      repositories/
        mobile/
          practice.repository.js    Practice SQL queries and persistence
      routes/
        index.js
        health.routes.js
        auth.routes.js
        mobile/
          practice.routes.js       Practice endpoint declarations
        teacher.routes.js           Quiz, question, class, student, session, reports
        mobile.routes.js
        response.js
      realtime/
        index.js
        handlers.js                 Speed Clash events
      migrate.js                    Apply ordered SQL migrations
    migrations/
      001_initial_schema.sql
    test/
      api.test.js
    package.json
    .env.example
  docs/
    ARCHITECTURE.md
    API.md                         Planned REST contract for web and mobile
    EVENTS.md                      Planned Socket.IO event contract
    postman/
      gameedu.postman_collection.json
  package.json                    Existing web tooling
```

The HTTP and realtime transports share the same API process. REST handles durable reads and writes. Socket.IO handles Speed Clash events; active question state is in memory and is lost on API restart. Rebut Sawah realtime behavior is not implemented.

Keep MySQL access in the API. Do not have browser or mobile clients connect to MySQL directly. The migration and local demo seed follow the supplied ERD. API environment secrets belong in the API environment, not in the web bundle.

The mobile practice endpoints use a route/controller/service/repository flow. Other teacher endpoints and the remaining mobile endpoints are still grouped in their role route modules and can be migrated incrementally. The API also includes Express startup, a MySQL pool factory, role-specific JWT middleware, a shared error envelope, schema migration, token issuance, local seed data, and Speed Clash handlers. There is no registration endpoint. Set `VITE_API_URL` to use the HTTP client; leave it blank to use browser-local preview data. Teacher session creation stores a draft, which the teacher can open to host a live Speed Clash session. Student game screens use REST for session joining and Socket.IO for live play.

## Request and state flow

1. `main.jsx` mounts `App.jsx` inside `BrowserRouter`.
2. `App.jsx` checks `/api/auth/me` through the configured API client and selects the protected Guru or Arena route group.
3. The auth and teacher flows use the HTTP API when configured and browser-local preview data otherwise.
4. `TeacherDashboard.jsx` maps teacher navigation to `/guru/...` routes and coordinates teacher screens. `services/teacherApi.js` owns the teacher endpoint paths and response mapping.
5. `ArenaDashboard.jsx` maps student navigation and live rooms to `/arena/...` routes. Preview mode uses the local room adapter; live mode uses student REST services and `services/socket.js`.
6. Arena presentation is split by responsibility:
   - `StudentDashboardView.jsx` renders student pages and progress summaries.
   - `GameSessionView.jsx` renders the active game for students or a teacher host.
   - `TerritoryBoard.jsx`, `Leaderboard.jsx`, and `AnswerReviewList.jsx` render game-specific regions.
7. `StudentDashboard.css` styles the student and game screens.

The preview room list refreshes while the student is outside a room. In live mode, a student can join a draft session and waits for the teacher to start; Socket.IO events carry the active questions, answer results, leaderboard, and game completion. Active question state is held in API memory and does not survive an API restart. Rebut Sawah realtime is not implemented.

## Source layout

```text
frontend/
  public/                         Static public files
  src/
    App.jsx                       Session check and feature entry point
    main.jsx                      React mount
    assets/                       Imported static assets
    layouts/
      GuruLayout.jsx              Guru route boundary
      ArenaLayout.jsx             Arena route boundary
    pages/
      guru/
        GuruDashboardPage.jsx     Guru route entry point
      arena/
        ArenaLoginPage.jsx         Existing room-code pairing flow entry point
        ArenaBerandaPage.jsx      Student/Arena dashboard entry point
        ArenaGamePage.jsx         Live game entry point
    theme/
      tokens.js                   Shared team color values
    components/                   UI shared across features
      BrandMark.jsx
      EyeIcon.jsx
      sidebars/
        StudentSidebar.jsx
        StudentSidebar.css
        TeacherSidebar.jsx
        TeacherSidebar.css
    features/
      auth/
        AuthPage.jsx               Sign-in and registration UI
      arena/
        ArenaDashboard.jsx         Student/game state and action coordinator
        StudentDashboard.css       Arena and student screen styles
        studentNavigation.js       Student route ids and labels
        components/
          GameSessionView.jsx       Active game presentation
          StudentDashboardView.jsx Student dashboard/page presentation
          AnswerReviewList.jsx
          Leaderboard.jsx
          TerritoryBoard.jsx
      teacher/
        TeacherDashboard.jsx        Teacher state and page coordinator
        TeacherDashboard.css
        components/
          PageHeading.jsx
        game-sessions/
          SessionsPage.jsx
          SessionSetupPage.jsx
        question-bank/
          QuestionsPage.jsx
          QuestionForm.jsx
    data/
      dummy.js                     Preview-only question data
    lib/
      demoApi.js                    Browser-local preview API and data
      api.js                        Compatibility re-export
    services/
      api.js                        HTTP client and preview-mode switch
      teacherApi.js                 Teacher endpoint mapping and response adapters
      socket.js                     Authenticated Socket.IO connection
    styles/
      App.css                       Global and shared application styles
    index.css                       Global reset and base styles
```

## Folder boundaries

- Keep feature-specific pages, state, and presentation together under `features/<feature>/`.
- Put a component under top-level `components/` only when it is shared across features.
- Keep browser persistence in `lib/demoApi.js` and HTTP behavior in `services/api.js`.
- Keep global styles in `styles/` and feature styles beside their feature.
- Add a new layer only when responsibilities or reuse justify it; avoid a generic `utils/` or `common/` bucket for feature code.

## Current preview API surface

`apiRequest` supports authentication, teacher questions/classes/reports, rooms, room history, and live room actions. With `VITE_API_URL` unset, these are local adapter paths implemented by `demoApi.js`, not network requests. State is held under the `gameedu.frontend-demo` and `gameedu.frontend-user` localStorage keys. With `VITE_API_URL` set, the paths are sent to the configured API and require corresponding server routes.
