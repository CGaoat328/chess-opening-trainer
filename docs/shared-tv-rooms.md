# Shared display and phone controllers

Status: proposed requirements and implementation plan; no network room functionality has been implemented. Existing static Pages delivery, private local history, and disabled production sync remain unchanged.

## Experience

Create a room on a TV browser or a laptop connected to a television. Display an expiring QR join link and short code. Phones join in their ordinary browser with a display name; no guest account or dedicated controller required. Host approves seats and can revoke access. The TV can be display-only while the host uses a phone. Use one authoritative game/session with multiple presentation and input clients.

- Solo: control a local bot game, puzzle, opening drill or analysis from a phone.
- Two players: assign White and Black independently; only the active side can submit moves. A host may explicitly allow one controller for both sides.
- Shared analysis: select a presenter or grant editing access; browse recorded moves, branch and inspect engine suggestions without modifying original games.
- Group study: participants submit private guesses; host reveals after submission or explicit close. No automatic attribution to a player's private mastery.
- Spectators: read-only public board and notation.
- Future: checkers via the existing English checkers rules and PDN path.

Phone UI: touch board or board-hidden compact controller, SAN/UCI/natural-language input, confirmation, directional and mode-specific controls, optional speech and haptics. TV UI: large board, clear turn and connection status, optional clocks and notation, engine output only in appropriate study modes. Do not expose private imports, credentials, review answers or engine recommendations during competitive play.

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
