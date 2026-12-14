# Shared display and phone controllers

Status: original requirements followed by implementation checkpoints through phase 105. The local companion, QR invitations, study proposals, presenter controls and optional configured HTTPS pilot are review candidates; physical device acceptance and public deployment are not complete. Earlier requirements/checkpoints are historical. Static Pages delivery, private local history and disabled production sync remain unchanged.

## Experience

Create a room on a TV browser or a laptop connected to a television. Display an expiring QR join link and short code. Phones join in their ordinary browser with a display name; no guest account or dedicated controller required. Host approves seats and can revoke access. The TV can be display-only while the host uses a phone. Use one authoritative game/session with multiple presentation and input clients.

- Solo: control a local bot game, puzzle, opening drill or analysis from a phone.
- Two players: assign White and Black independently; only the active side can submit moves. A host may explicitly allow one controller for both sides.
- Shared analysis: select a presenter or grant editing access; browse recorded moves, branch and inspect engine suggestions without modifying original games.
- Group study: participants submit private guesses; host reveals after submission or explicit close. No automatic attribution to a player's private mastery.
- Spectators: read-only public board and notation.
- Future: checkers via the existing English checkers rules and PDN path.

Phone UI: touch board or board-hidden compact controller, SAN/UCI/natural-language input, confirmation, directional and mode-specific controls, optional speech and haptics. TV UI: large board, clear turn and connection status, optional clocks and notation, engine output only in appropriate study modes. Do not expose private imports, credentials, review answers or engine recommendations during competitive play.

## Controller surfaces and study workflows

Treat the phone as a mode-specific command panel, not a duplicate of the TV. Reuse the existing board adapter, analysis tree, opening catalogue, personal explorer, repertoire, local engine, puzzle and review models. Allow a miniature board, board-hidden button panel, or combined view. Keep the TV readable at couch distance, with persistent turn, selected move, presenter, connection and mode indicators. Optional layout presets: board only; board and notation; board, evaluation and lines; presentation with annotations. The host controls what the TV reveals independently of phone controls. Keep buttons reachable in portrait, allow landscape, and distinguish local phone preferences from shared display settings.

### Analysis and review

- Navigate root, parent, selected child, end of selected line, siblings, exact ply or bookmarked position; show SAN and complete move path.
- Play legal moves for either side, branch from any earlier position, compare sibling continuations, switch or promote the main line, undo edits, and delete branches only after explicit confirmation. Preserve the original imported game.
- Control Stockfish locally on the host: start/stop, supported search budget, available MultiPV lines, evaluation/arrow visibility, and replay chosen engine line. Stop or discard stale searches on position or mode changes; never apply an engine move silently.
- Select marks, arrow origin/destination and color on the phone; render on the shared board. Edit per-node notes, glyphs and bookmarks. Preserve separate transient cursor/laser-pointer state and persistent annotations. No speculative annotation writes to the original game.
- Select from authorized shared game/workspace choices, load PGN/FEN or legal move prefix, copy current position or annotated PGN, save a named workspace or selected repertoire line through existing validation. Private library remains host-local and is not enumerated to guests by default.
- Review a completed game with jump-to-mistake, next/previous significant decision, original versus recommended continuation, evaluation history and explicit transfer to personal puzzle practice. Reuse stored verified reports; do not invent grades.

### Opening laboratory

- Find an opening by name, ECO, move sequence or position. Select white/black orientation, and load a chosen starting position with its legal prefix.
- Freely test moves for both sides, explore alternative branches and compare resulting positions. Show opening catalogue/theory separately from the user's observed reply counts and optional external opening data. Label sample counts, sources and unavailable data; never equate frequency with quality.
- Let a local bot play one side from the chosen opening position, with adjustable difficulty and optional prepared/common/varied replies. Support reset to a checkpoint, change opponent response, replay same line, switch sides and return to free analysis without destroying the study.
- Start exact-line drill, unscored branch rehearsal or a personal mistake exercise from the current position where supported. A speculative line or replayed prefix is not scored as completed recall. Hints, assisted attempts, backtracks and actual completed decisions use the existing event rules.
- Compare two or more selected continuations using named branches; optionally show side-by-side boards on the TV. Save a selected legal line deliberately to repertoire, without silently overwriting existing lines. Support explicit export to existing PGN/Lichess study handoff where available.

### Shared study and group play

- Presenter mode: only host or designated editor changes the public board. Guests may request control or submit a suggested move/variation. Presenter can accept a legal proposal as a new branch or reject it without altering the tree.
- Private sandbox: guests can explore a copy of the public position on their own phone, preserving the public board. Share a proposal deliberately with its parent revision and move path. Warn when its parent is stale; never silently rebase or overwrite a shared branch. Private notes stay on the phone unless shared.
- Group puzzles and guess-the-move game review: hide solutions, engine output and other submissions until host reveals. Show who has submitted without showing answers. Allow discussion, compare legal candidates, optionally replay the solution, then move to next exercise. Do not mix group guesses into private training progress automatically.
- Pass presenter control, read-only spectators, optional co-analysis, and explicit role revocation. In competitive play, restrict moves to active seat and disable engine, opening statistics, solution previews and study commands. Switching from play to study is deliberate; preserve the completed or paused game as a separate record.
- Phones may select board-only TV presentation and private permitted analysis in study mode, but no private engine assistance during competitive play. Room snapshots sent to players must exclude hidden data, not merely hide it with CSS.

### Input and acceptance

Use semantic actions across touch, keyboard, controller, typed SAN/UCI, system dictation and optional microphone speech. Mode-aware actions include back/forward, go to move number, switch branch, engine on/off, show/hide evaluation, hint, repeat, next exercise, mark square, draw arrow, save variation and stop. Ambiguous or destructive actions require confirmation. Use device-local input settings and opt-in speech; no continuous microphone by default. Avoid duplicate actions from key repeat, touch, reconnect or simultaneous clients.

Acceptance scenarios: navigate an imported game on TV using a phone; branch from an earlier opening move and compare two continuations; reset a bot game to the opening checkpoint; preserve a private proposed branch until presenter accepts; verify a read-only guest cannot mutate; verify hidden solutions are absent from guest snapshots; reconnect after phone lock without replaying a command; save a workspace and compare annotated PGN export; verify play mode rejects analysis commands. Test narrow phones, landscape TV, physical iPhone and Android, two independent devices and real LAN/hosted transports. These are proposed requirements, not implemented or validated features.

## Transport and authority

Build the state machine, command schema and transport interface independently. Begin with two same-origin browser tabs using a test transport or BroadcastChannel; this is a UI/protocol prototype, not multi-device networking. For ordinary usage, prefer an optional HTTPS hosted room relay with expiring rooms and QR pairing, because a static website cannot itself listen for connections from other phones. A narrowly scoped relay should handle room membership and commands/snapshots, not sync entire private libraries. Review hosting costs, abuse controls, retention and authorization before deploying any external service. Hosted networking requires internet; solo offline app still works independently.

Offer an optional local LAN host companion for internet-free household play. A laptop or other capable device runs a local HTTP/WebSocket server, serves a lightweight controller/display client, binds to the intended LAN and shows its address in the QR code. Do not rely on direct connections from an HTTPS origin to insecure LAN endpoints; browser local-network access, certificates and secure-context requirements must be tested. Plain LAN HTTP limits some features, including service workers and microphone APIs, and is not confidential against network observers. Provide explicit trusted-network guidance, short-lived credentials and no router port forwarding. Do not assume Wi-Fi permits client-to-client traffic; guest network isolation and firewalls may prevent it.

Defer direct WebRTC until after a reliable first transport: signaling, ICE, potential relays, reconnects and background suspension require additional work. Screen mirroring and Bluetooth HID/gamepad control remain useful independent options, not substitutes for multi-user rooms.

## Protocol and security

One authoritative host validates chess rules using existing chess.js and preserves full move history for repetition and export. A relay must enforce membership/role permissions and reject unauthorized commands; the authoritative host checks turn, mode, legal move, expected room revision and command ID. Commands have unique IDs, room epoch and expected revision. Duplicate/reordered commands cannot advance the state twice. Broadcast committed revisions and snapshots; stale clients request current state. Use separate unguessable seat/host tokens, short join code only for discovery, expiring invitations, rate limits, explicit guest approval and revoke controls. Keep spectator tokens read-only. Use HTTPS/WSS for hosted transport. Do not put private tokens into logs or shared display links. Room closure/host disconnect pauses mutation until explicit recovery; do not silently transfer host authority.

Persist the final game once in the host's existing local library with stable game ID and explicit export/share options. Analysis branches are separate from original game records. No automatic import of guest games or training into personal accounts. No production Supabase migration or live deployment without separate authorization.

## Build order

1. Define versioned role-aware commands, snapshots, room reducer and deterministic protocol tests (invalid/stale/duplicate moves, simultaneous requests, disconnection).
2. Implement TV layout and phone controller using same-device test transport; support solo and two-player chess with exact turn enforcement and local game save.
3. Implement an isolated hosted relay pilot with expiring pairing and reconnects; test real iPhone, Android, desktop and multiple browser contexts. No live deployment without approval.
4. Add optional LAN host transport with no internet required after installation, test real Wi-Fi, client isolation and security limitations.
5. Extend to analysis, engine controls, puzzles, group study and checkers. Include physical TV, HDMI, phone rotation/lock/reconnect and role-privacy checks. Keep release scope explicit.

## References

- MDN BroadcastChannel: https://developer.mozilla.org/en-US/docs/Web/API/Broadcast_Channel_API
- MDN WebRTC connectivity: https://developer.mozilla.org/en-US/docs/Web/API/WebRTC_API/Connectivity
- MDN secure contexts: https://developer.mozilla.org/en-US/docs/Web/Security/Defenses/Secure_Contexts
- MDN local network access: https://developer.mozilla.org/en-US/docs/Web/Security/Defenses/Local_network_access

### Implementation checkpoint

The initial shared local command adapter lives in `src/lib/board/control-actions.ts`. It resolves moves and mode-specific action capabilities; each activity retains its authoritative handler. Distance controls are reused in puzzles, local chess and analysis. This is not a room protocol: network authorization, serial revisions, command IDs, and server/host validation still need separate implementation. No external service has been enabled.

The first native gamepad integration uses browser standard button mappings and explicit activation in distance controls, with single rising-edge actions and disconnect/visibility/focus safeguards. This is local control, not a phone-to-TV transport. Custom mappings, physical-device checks and spatial board navigation remain planned.

### Initial room prototype

The Shared TV rooms route now uses an in-memory role-aware reducer and explicit invitation links, board-only display, hidden-board controller, move tree and shared navigation. Tab mode uses BroadcastChannel and is restricted to a trusted same-origin browser profile; messages are not confidential from other scripts in that profile. Host role controls display/revocation, play seats alone move in games, editor and host can branch in study, spectator is read-only. No claim of cross-device support for tab transport. LAN client contract is present but needs a running companion. Completed play games can be saved explicitly using a stable local ID. Study trees are ephemeral; no private libraries or analysis reports are transmitted. No public deployment.

## Running the optional LAN companion

From a local checkout with Node 24 and dependencies installed, run a root-path build (do not set BASE_PATH), then `npm run room:lan -- --host 0.0.0.0`. Default port 4180. Open the printed LAN address on the television browser or HDMI-connected computer, create a LAN room, and share the role invitation URL with each phone. Use the LAN address, not localhost, on the host too, so copied links resolve on the phones. Default `npm run room:lan` listens only on 127.0.0.1. Stop with Ctrl+C after saving completed games.

The companion is an initial trusted-network HTTP prototype. It has no TLS and no authentication beyond secret room/role links. Do not use public or untrusted Wi-Fi, expose it through router port forwarding, or deploy it as a public service. Requests are same-origin, Host restricted, bounded and rate limited; invite credentials are in URL fragments and POST bodies, never in query strings. Anyone who can observe unencrypted network traffic can see the credentials and room data. Host inactivity pauses moves after 30 seconds; returning to the LAN host link resumes authority. Rooms disappear when server stops or expire after two hours of host inactivity. There is no automatic persistence of room trees or token rotation on every reload. Clipboard and direct speech may be unavailable on HTTP; typed moves remain available. Physical devices, QR pairing, bot play and full analysis integration are outstanding.

### Opening laboratory checkpoint

Shared study rooms can start from an explicitly supplied main-line PGN or FEN. Host Stockfish provides requested study evaluation and legal continuations. Study controls save a copy of the tree to the existing named workspace library or selected path to repertoire; they never overwrite the source. A new bot-test tab carries only the explicitly selected legal line, not the room credentials or original library. The original study remains open. Bot room host runs Stockfish and the invited human seat submits moves; host inactivity pauses mutation. Engine search output is limited to study mode. No group private proposals, annotated branch transfer, compare-board UI, hosted relay or real-device certification yet.

### Group challenge checkpoint

A study host can invite up to eight named-by-index guest controllers, set a prompt and optionally a single legal expected move, and lock one guess per guest. Host explicitly reveals answers; correctness is against the chosen move, not an engine judgment. The shared tree and engine lines are withheld during the round, and guesses are never added to personal recall statistics. The full study returns unchanged when the round ends. This is not yet a private variation sandbox or automatic group puzzle curriculum. The trusted tab and plain LAN transport limitations still apply.

### Checkers room checkpoint

Two-player English checkers uses the same room authority and invitation protocol, black first, complete mandatory capture sequences, explicit draw offers/claims, and local completed PDN save. The phone can tap pieces or type a complete numbered move; the TV renders the shared position. Checkers orientation remains fixed, and bot checkers and controller remapping remain future work. No public service or physical acceptance claim.

The Phase 105 browser workflow now exercises actual loopback HTTP companion connections from independent browser profiles. Physical Wi-Fi, TV and device validation remain separate requirements. Invite links are still manual rather than locally generated QR codes; no hosted relay is enabled.

### QR pairing checkpoint

LAN invitations now have an explicit Show QR button for each seat/guest. The code is generated locally (no remote QR provider), includes the same fragment-based invitation URL, and can be hidden after joining. Room role tokens remain bearer credentials; only show the appropriate QR to the intended guest. The encoder accepts ASCII URLs up to 271 bytes; longer links fall back to manual copy. Independent reference matrix tests are included; actual camera scanning on a television remains a physical-device check.

### Private study and annotation controls

Guest controllers can start a local private board, navigate a line and explicitly propose its selected continuation. The host can accept a legal proposal at its original position or reject it; the shared tree is not changed by private exploration. Pending proposals are visible only to the author and host, bounded to 4 per guest/32 total, removed on guest revocation. Notes and arrows/circles attach to shared study positions and are included when saving a workspace. Challenge snapshots exclude these annotations and proposals. Earlier study data that a participant has already seen cannot be recalled. The private board is ephemeral and is not preserved when leaving the room or entering a group challenge.

### Presenter and opening laboratory refinement

A separate presenter link lets the host operate TV presentation from a phone without sharing host credentials. Enter TV presentation on the display, then choose board, notation, study analysis or two-position comparison from the presenter controller. The presenter cannot make moves in competitive play or close/revoke rooms. Study import includes explicitly supplied annotated PGN variations (original tags omitted), and the host may export an annotated study, save workspace/line, promote or remove selected branches after confirmation. Branch edits are disabled with pending proposals; old private drafts must match tree generation. Engine continuations are added only when requested. Bot restart preserves the original opening path and increments the game epoch, so a later completed game cannot overwrite an earlier saved attempt. Real TV testing remains outstanding.

## Optional HTTPS hosting pilot (not deployed)

The companion can be configured with a trusted TLS certificate, matching private key, hostname and a randomly generated creation key of at least 32 characters supplied via `OCT_ROOM_CREATION_KEY`. Start only on an approved host with the root-path build: `npm run room:lan -- --host 127.0.0.1 --port 4180 --public-host your-approved-hostname --tls-cert /path/to/cert.pem --tls-key /path/to/key.pem`. Binding to a public interface requires a separate deployment review. The hostname must resolve to the server and the certificate must be trusted by the client; do not bypass TLS warnings. On the HTTPS site choose Configured HTTPS room pilot and enter the creation key. Guest invite links and QR codes do not include that key. The test generates its own disposable certificate using OpenSSL and verifies TLS with the test CA; no real certificate or secret is committed. This is an in-memory self-hosted pilot, not a hardened multi-tenant public service. Use monitored infrastructure, managed renewal and a security review before exposing it externally; do not expose the plain HTTP LAN server publicly. The hosted service remains disabled by default.

## Windows quick start and release acceptance (candidate)

Use a separate local checkout of the candidate, Node 24 and a trusted home network. These commands are for PowerShell; `npm.cmd` also works when PowerShell blocks npm.ps1. Do not run them against a checkout containing uncommitted work or private data.

```powershell
node --version
npm.cmd ci
Remove-Item Env:BASE_PATH -ErrorAction SilentlyContinue
npm.cmd run build
npm.cmd run room:lan -- --help
npm.cmd run room:lan -- --host 0.0.0.0 --port 4180
```

Keep the terminal open. Use the printed LAN address on the host browser and phones, not 127.0.0.1. A TV without a suitable browser can use HDMI from the host computer. Allow the Node process through the Windows firewall only on the trusted private network if required; do not disable the firewall, allow public profiles or port-forward. If several adapters are printed, use the address reachable on the same Wi-Fi. A guest Wi-Fi may isolate clients. Use Ctrl+C to stop after explicitly saving or exporting games and studies. Rooms are ephemeral; the companion does not back up the device-local library.

The startup parser now rejects unknown and duplicate options, missing values, invalid port/host and incomplete HTTPS configuration before opening files or a listening socket. Use the help command for supported flags. The certificate files, DNS and creation key still require separate configuration; help and parsing are not deployment or network acceptance.

### Physical test record

Record candidate commit, OS/browser, phone/controller models, network type, and pass/fail/not-run plus reproducible observations. Keep real room tokens, private PGNs, creation keys and screenshots containing them out of Git. Use synthetic data. Run all applicable scenarios on the same candidate; a browser-emulation result is not a physical pass.

| ID | Scenario | Expected result |
| --- | --- | --- |
| LAN-01 | Start root build on loopback, then explicitly on trusted LAN | Loopback not reachable from phone; LAN URL reaches host, TV and phone |
| LAN-02 | Scan separate White/Black QR invitations | Both phone controllers see same board; wrong seat and stale moves rejected |
| LAN-03 | Lock phone, reconnect, revoke seat, close host | No duplicate moves; revoked role rejected; host inactivity pauses mutation |
| LAN-04 | Create bot room from opening, reset and save two completed attempts | Legal responses; distinct saved game IDs; no competitive engine lines |
| LAN-05 | Shared study with presenter, proposal, annotation and comparison | Correct TV layout; proposals private until acceptance; exported study matches |
| LAN-06 | Group challenge with two phones | Answers and evaluation hidden until explicit reveal; study restored unchanged |
| LAN-07 | Complete English checkers capture and draw | Full capture required; same saved PDN on retry |
| INPUT-01 | Physical remote/gamepad, remapped confirmation, held button, focus loss | One action per press; no hidden or stale moves |
| INPUT-02 | Stationary mounted phone, real speech consent, PiP and noise on a secure origin | Separate confirmation, cancel and stop work; no unintended move |
| OFFLINE-01 | Safari and installed PWA, airplane mode and relaunch | Cached routes and engine available; saved synthetic records retained |

If a check fails, capture the exact action, expected/actual behavior, time and redacted error output. Keep release gates open until evidence is reviewed. See [offline acceptance](offline-pwa.md) and [release stabilization](release-stabilization.md).


## Optional persistent two-player LAN rooms (Phase 107 candidate)

The default companion still keeps rooms in memory. To opt into same-room restart recovery for two-player chess and English checkers, use a dedicated private directory on a local disk, outside the static build directory and outside the repository. The directory must already exist. On Windows use a directory restricted to your own user account (review its ACL); on Unix use mode 0700. Do not put it in a shared or synced directory.

PowerShell example, after building the root-path application:

```powershell
$roomState = Join-Path $env:LOCALAPPDATA 'OpenChessTrainer\RoomState'
New-Item -ItemType Directory -Force -Path $roomState | Out-Null
npm.cmd run room:lan -- --host 0.0.0.0 --port 4180 --state-dir "$roomState"
```

Use the same private directory, host address and port when restarting. Existing controller and host links remain usable for retained rooms. A restored unfinished room pauses until its host reconnects. Game history, revision, seat revocations, draw offers and recent command receipts are retained. The existing two-hour host inactivity expiry and maximum eight-room limit remain in force. Study and bot rooms are not durable in this version. The HTTPS pilot deliberately rejects this option.

Each accepted game command is written to a checksummed versioned state file before success is returned. Writes use a flushed temporary file followed by replacement; Unix also flushes the directory. Windows directory flushing is not implemented, so abrupt power-loss durability is not guaranteed. Only one server may use a state directory. If a write fails, the room API fails closed; stop the server and investigate instead of deleting or resetting state. A corrupt or unsupported file blocks startup, rather than silently starting an empty authority. No migration from arbitrary files is supported.

The private state file contains **bearer invitation credentials**, unlike exported game checkpoints. Keep it out of Git, ordinary backups shared with others, screenshots and served directories. File permissions and single-writer locking are checked; Windows directory ACLs require operator verification. This storage is not encrypted by the app, not a public hosting service and not protected against a malicious local account. Keep disk encryption and filesystem access controls enabled.

Stop normally with Ctrl+C to release the state lock. After an abrupt termination, the lock file may remain. Verify that the prior server process is completely stopped before manually removing only the stale `rooms.lock` in the private directory. Do not remove the state file or bypass a live lock. A corrupted or failed state file should be preserved for diagnosis; the separate manual game checkpoint remains the recovery fallback.

### Additional acceptance cases

- Restart the companion with synthetic chess and checkers games, reconnect the original host and seat URLs, confirm history and correct turn, and reject revoked invitations.
- Retry a previously committed command with its original ID after restart; the revision must not advance again.
- Attempt a second server using the same directory, an overlapping static directory, a corrupt file and a failed write; confirm safe refusal with no silently discarded state.
- Check actual Windows permissions, normal shutdown, abrupt stop/stale-lock recovery, and physical phone reconnection. No Windows power-loss, physical-device or production acceptance is implied by the automated Linux tests.


## Phase 113 — one-command local startup

From a clean candidate checkout with Node 24, install the locked dependencies once:

```powershell
npm.cmd ci
npm.cmd run room:start
```

This rebuilds the root-path local-first app and serves it only on loopback (127.0.0.1:4180). To share with phones or a TV on trusted Wi-Fi, explicitly choose:

```powershell
npm.cmd run room:start -- --trusted-lan
```

Use the printed LAN address on every device, not localhost. Stop the server with Ctrl+C before rebuilding. The launcher uses the current checkout's local Vite and tsx dependencies, not a global installation; it overrides inherited Pages base paths and development cloud flags. It does not install dependencies, alter PowerShell policy, change firewall rules, download additional packages, provision services or deploy anything.

Optional persistent two-player games (use a private account-restricted directory outside the repo and build):

```powershell
$roomState = Join-Path $env:LOCALAPPDATA 'OpenChessTrainer\RoomState'
New-Item -ItemType Directory -Force -Path $roomState | Out-Null
npm.cmd run room:start -- --trusted-lan --state-dir "$roomState"
```

Review the directory ACL first. Use the same host address and port on restart. The ordinary launcher never enables persistence by itself. The original room:lan CLI remains available for an existing root build and separately configured HTTPS pilots. For flags run npm.cmd run room:start -- --help. Never port-forward or expose the plain HTTP companion publicly.

The Windows CI smoke job builds from a disposable checkout and checks loopback startup, the room page, the API and inherited base-path isolation. It does not verify a user's firewall, real Wi-Fi, private directory ACL, physical TV/controller or Windows power-loss recovery. Integrated validation remains required.
