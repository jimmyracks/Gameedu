# GameEdu realtime events

> Status: Socket.IO transport, JWT handshake, Speed Clash, and Rebut Sawah handlers are implemented. Active session state, answers, territory grid ownership, and scores persist in MySQL (`sesi_state` and `petak_sawah`).

## Connection

- Connect to the Socket.IO server at the API origin using the default namespace.
- Send the JWT in `auth.token`; the server verifies it and records `{ id, role }` on `socket.data.user`.
- `room:join` carries `kodeRoom`; it does not repeat the token in the event payload because authentication already happens in the handshake.
- Reconnects must re-authenticate. Reject expired or invalid tokens.

## Speed Clash event catalogue

| Event | Direction | Authorized role | Payload / data |
| --- | --- | --- | --- |
| `room:join` | Client → server | Guru host or Murid | `{ "kodeRoom": "482913" }` |
| `room:player-joined` | Server → smartboard | Server | `{ "nama": "...", "tim": "A" }` |
| `game:start` | Smartboard → server | Guru host | `{ "sesiId": "..." }` |
| `question:show` | Server → all room members | Server | `{ "soalId": 12, "nomor": 1, "tipe": "pilihan_ganda", "teks": "...", "opsi": [], "durasiDetik": 30 }` |
| `answer:submit` | Mobile → server | Murid in the room | `{ "soalId": 12, "opsi": "A", "waktuMs": 12000 }` or `{ "soalId": 12, "isian": "...", "waktuMs": 12000 }` |
| `answer:count` | Server → smartboard | Server | `{ "sudah": 2, "total": 5 }` |
| `answer:reveal` | Smartboard → server | Guru host | `{ "soalId": "..." }` |
| `answer:result` | Server → answering student | Server | `{ "benar": true, "poin": 100, "kunci": "A", "pembahasan": "..." }`; written questions return the accepted text as `kunci` |
| `leaderboard:update` | Server → room members | Server | `[{ "nama": "...", "poin": 100 }]` |
| `question:next` | Smartboard → server | Guru host | `{}` |
| `game:end` | Server → room members | Server | `{ "juara": "...", "skorAkhir": [] }` |

### Speed Clash behavior

- `question:show` never includes the stored answer text for an `isian` question; those questions have an empty `opsi` array.
- Students may join a draft session and wait in the room while the teacher prepares it.
- A host may start only a `speed_clash` session. Starting `rebut_sawah` returns status `501` until its rules are implemented.
- Points are currently 100 for each correct answer.
- `game:start` keeps the active question index in process memory. A restart during an active game does not restore that index, although submitted answers remain in MySQL.

## Territory Grid (Rebut Sawah) events

| Event | Direction | Authorized role | Payload / data |
| --- | --- | --- | --- |
| `sawah:pick` | Turn student → server | Murid on current turn | `{ "cell": 0..24, "opsi": "A" }` or `{ "baris": 1..5, "kolom": 1..5, "opsi": "A" }` (or `isian`) |
| `sawah:skip` | Smartboard → server | Guru host | `{}` (or via `question:next` on `rebut_sawah`) |
| `sawah:update` | Server → room members | Server | `{ "board": [], "petak": [], "currentPlayerId": "...", "timGiliran": "A", "filledCount": 1, "finished": false }` |

## Security and persistence rules

- Never include the answer key in `question:show`. Reveal it only after the host sends `answer:reveal`.
- The server loads the correct answer, validates submissions, calculates points, and persists results; never trust a client-supplied correctness value or score.
- Verify room membership and role for every event. A database unique key prevents a student from submitting more than one answer per session question.
- Store game results before emitting `game:end`.
- The mobile app uses the authenticated handshake token rather than sending the token again in `room:join`; notify the mobile team of this detail.

The web preview continues using its preview adapter. In live mode, the teacher dashboard opens draft sessions as the host and controls start, reveal, and next-question events. Students join through the mobile REST endpoint and then join the Socket.IO room. Rebut Sawah is not supported by these handlers.
