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
- A host may start either a `speed_clash` or `rebut_sawah` session.
- Speed Clash awards 100 points for each correct answer. Rebut Sawah awards the value of the claimed tile for a correct answer; an incorrect answer makes the selected tile neutral.
- Active session state is persisted in MySQL (`sesi_state`). Rebut Sawah board state is persisted in `petak_sawah`.

## Territory Grid (Rebut Sawah) events

| Event | Direction | Authorized role | Payload / data |
| --- | --- | --- | --- |
| `sawah:pick` | Turn student → server | Murid on current turn | `{ "cell": 0..24, "opsi": "A" }` or `{ "baris": 1..5, "kolom": 1..5, "opsi": "A" }` (or `isian`) |
| `sawah:skip` | Smartboard → server | Guru host | `{}` (or via `question:next` on `rebut_sawah`) |
| `sawah:update` | Server → room members | Server | `{ "board": [], "petak": [], "currentPlayerId": "...", "timGiliran": "A", "filledCount": 1, "finished": false }` |

### Rebut Sawah behavior

- The game uses a 5 × 5 board. Students take turns selecting an empty tile and answering the active question.
- A correct answer assigns the tile to the student and their team, and adds the tile's value to their score. An incorrect answer marks the tile neutral.
- The turn and question advance after each answer. The host can skip a stalled turn with `sawah:skip`.
- The game ends when all 25 tiles are claimed or neutral. The final board and leaderboard are emitted before `game:end`.
- Session state and tile ownership are stored in MySQL and are reloaded when a room is joined again after an API restart.

## Security and persistence rules

- Never include the answer key in `question:show`. Reveal it only after the host sends `answer:reveal`.
- The server loads the correct answer, validates submissions, calculates points, and persists results; never trust a client-supplied correctness value or score.
- Verify room membership, role, and current turn for every event. Speed Clash prevents duplicate answers for the same student and question; Rebut Sawah validates the active turn and selected tile.
- Store game results before emitting `game:end`.
- The mobile app uses the authenticated handshake token rather than sending the token again in `room:join`; notify the mobile team of this detail.

The web preview continues using its preview adapter. In live mode, the teacher dashboard opens draft sessions as the host and controls the game. Students join through the mobile REST endpoint and then join the Socket.IO room. Rebut Sawah uses `sawah:pick` for student turns and `sawah:skip` for host-controlled skips.
