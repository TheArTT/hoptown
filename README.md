# Hoptown

A fast-movement multiplayer arena shooter that runs in the browser, built with Three.js. Play it at **https://fast-na-ana.github.io/hoptown/**

![Three.js](https://img.shields.io/badge/Three.js-000000?style=flat-square&logo=threedotjs&logoColor=white)
![JavaScript](https://img.shields.io/badge/JavaScript-F7DF1E?style=flat-square&logo=javascript&logoColor=black)
![WebRTC](https://img.shields.io/badge/WebRTC-P2P-333333?style=flat-square&logo=webrtc&logoColor=white)
![No server](https://img.shields.io/badge/backend-none-2ea043?style=flat-square)

- **Movement:** bunny hopping, air strafing, double jump, slides, jump pads
- **Fall damage** applies on every map. Drops up to 5 m are safe. Each additional meter costs about 10 HP. A late double jump or Blink can break a fall, and jump pads cushion landings.
- **Weapons:** VX-9 rifle (auto, red-dot sight, spray pattern), LR-7 Longbolt sniper (bolt-action, scoped; a scoped headshot kills), K-12 sidearm and the Arc Knife (one hit kills). Includes bullet holes, headshots, and animated reloads, bolt cycling and slashes
- **Utility:** frag grenades (with knockback) and a blink disc you throw and then teleport to
- **Maps** (original layouts, built from classic arena-design principles):
  - **Maple Court:** two houses facing each other across a cul-de-sac, with staggered trucks, side yards and backyards for flanking, and trampolines up to the roofs.
  - **Sunstone:** a desert market town with three lanes (a long road, a mid street with an arch choke, and a covered bazaar) crossing at a central plaza, plus rooftops and walled team bases.
  - **Saltworks:** a 5v5 plant & defuse map in a coastal salt works, with two sites (a boiling-house yard and a sunken boat slip) linked by a terraced mid courtyard.
  - **Drill Hall:** a compact, mirrored indoor warehouse for 1v1 and 2v2. Plywood and drywall can be shot through; concrete and steel stop bullets.
  - **Glasshouse:** a botanical arena with nursery sheds, lily ponds, service yards, and a raised conservatory deck accessible by stairs and jump pads.
  - **Switchyard:** a freight yard with staggered railcars, an elevated crossing reached by stairs or jump pads, and two loading sites for Plant & Defuse.
- **Modes:**
  - **Free For All:** first to 20 kills.
  - **Team Deathmatch:** first team to 40 kills.
  - **Capture the Flag:** 3 captures wins. Dropped flags return after 15 seconds, and you can't blink while carrying the flag.
  - **Plant & Defuse:** attackers carry a charge to one of two sites and defenders stop or defuse it. One life per round, money and a buy menu between rounds, and sides swap at half time.
- **HUD:** round timer, respawns, score, kill streaks, kill feed and scoreboard, plus a **minimap**:
  - Teammates are always shown.
  - Enemies appear only while you can see them.
  - Teammates' death spots are marked.
  - Press **M** for the full-screen map.
- **Bots:** 0–9 bots at Easy, Medium, Hard or Legendary. They pathfind, strafe, jump, throw grenades and knife you up close (see [Bot AI](#bot-ai))
- **Multiplayer:** Default peer-to-peer or an optional self-hosted room server. Create a room and share the link (see [How multiplayer works](#how-multiplayer-works))
- **Characters:** preview and choose Hopper, Rivet, Glitch, or Moss before spawning. The choice changes your appearance and carries over to your next match.

## How multiplayer works

The game is a static site. When **Server address** is blank, players connect through WebRTC and public relays.

```mermaid
flowchart LR
    A[Player A] <-- WebRTC data channel --> B[Player B]
    A <-. relay fallback: MQTT over WSS .-> R[(Public MQTT brokers)] <-. relay .-> C[Player C]
    A -. signalling .-> S[Nostr · MQTT · BitTorrent trackers]
    B -. signalling .-> S
```

- **Redundant signalling.** Peers find each other through several independent public signalling networks at once (Nostr relays, MQTT brokers, BitTorrent trackers) using [Trystero](https://github.com/dmotz/trystero). Whichever introduces two players first wins, and links fail over between networks.
- **Relay fallback.** On restrictive networks the direct WebRTC connection can fail (UDP blocked, client isolation, no NAT hairpinning). Every player also joins a room topic on public MQTT brokers over secure WebSockets, and any peer without a working direct link has its traffic relayed through them. Latency is slightly higher, but the match still connects.
- **One identity per peer.** Each player has an app-level id, learnt in a small handshake on every link, so the game sees one peer however many links it has to them.
- **Host-authoritative state.** One player's browser is the host. It owns the match and round state, the bots, and everyone's money and inventory; the others mirror it.
- **Host election without synchronised clocks.** The player who has been hosting longest wins (ties go to the lower id). Hosts broadcast their hosting *age* rather than a timestamp, so clocks on different machines never need to agree. A newcomer never takes over an existing room, and two rooms that formed separately merge automatically once their players can see each other.
- **Host migration.** If the host leaves or goes silent, the lowest remaining id takes over, rebuilds the bots and re-syncs everyone. The match keeps going.

### Self-host a room server

Install Python 3.9 or newer, then run these commands from the repository:

```sh
python3 -m pip install -r requirements.txt
python3 room_server.py --host 127.0.0.1 --port 8765
```

For local play, serve the game over HTTP (for example with `npm run serve`) and enter `ws://127.0.0.1:8765` in **Online room → Server address**. Create a room and share its invite link. The invite fills in both the room code and server address.

For the GitHub Pages site, browsers require a trusted TLS endpoint. Run the server behind a reverse proxy that supports WebSocket upgrades and forwards the query string, or run it directly with a certificate:

```sh
python3 room_server.py --port 8765 \
  --cert /path/to/fullchain.pem --key /path/to/privkey.pem \
  --origin https://theartt.github.io
```

Open the relay port on your server and enter its public address, for example `wss://game.example.com:8765`. With a reverse proxy on port 443, use its public URL, which may include a path such as `wss://game.example.com/rooms`. Use the same address and room code on every client. Leaving the address blank selects the default connection.

The Python process relays room traffic. The room host's browser still runs the match and manages players. Room codes identify rooms and anyone who knows a code and can reach the server can join. Use `--origin` to restrict the browser origins allowed by the server, and run `python3 room_server.py --help` for client limits and other settings.

## Bot AI

Bots navigate with **A\*** over a waypoint graph for each map, then acquire targets, strafe, jump, throw grenades and switch to the knife up close. Each difficulty is a set of tuned parameters rather than a different code path:

| | Reaction time | Aim error | View range | Headshot bias | Grenade use |
|---|---|---|---|---|---|
| **Easy** | slow | high | narrow | rare | rare |
| **Legendary** | fast | low | wide | frequent | frequent |

Medium and Hard sit in between. Other parameters cover turn speed, spray control, burst length and how quickly a bot forgets a target it lost sight of.

## Controls
| Key | Action |
|---|---|
| WASD | Move |
| Space | Jump. Press again in the air to double jump. Hold it to bunny hop |
| Shift / C | Crouch. Slides if you're running |
| LMB / RMB | Fire / aim down sights |
| 1, 2, 3, 4, wheel | Rifle / sniper / pistol / knife |
| V | Quick knife |
| H | Show or hide the in-game help |
| R | Reload |
| G | Grenade |
| Q (or E) | Throw the blink disc. Press again to teleport to it |
| Tab | Scoreboard |

## Development
```
npm install
npm run build   # bundles src/ -> dist/game.js
npm run serve   # http://localhost:8123
```
Add `?local=1` to the URL to test multiplayer between tabs of the same browser without WebRTC. It swaps the network layer for a `BroadcastChannel` transport behind the same interface.

### Tests

`test/` has 51 headless-browser scripts (Puppeteer). They open several game clients in one browser over the local transport and check real behaviour: joining, mode rules, rounds and the plant economy, host migration (close the host and check the match continues), map integrity, combat, movement and frame-time performance. Start the dev server, then run any script:

```
npm run serve &
node test/migrate.mjs
```

The scripts expect Chrome at `/usr/bin/google-chrome`.

Fonts: Archivo and Space Mono (SIL Open Font License), self-hosted in `fonts/`.

## Rooms
- **Host tools:** pause with Esc and the player list appears. The host can send a player to the **AFK box**, a sealed glass room above the map where nobody can shoot or be shot, or **kick** them.
- **AFK:** in an online room, a player who sends no input for 60 seconds is moved to the AFK box automatically. Press **Enter** to rejoin.

## Performance
- **Settings → Graphics quality:** Low turns shadows off and lowers resolution. Medium is the default. High sharpens shadows and resolution.
- **Settings → Show FPS:** shows frame rate and the worst frame time.

## Credits

Built by Abdullah Saeed with AI assistance from Anthropic’s Claude and Claude Code and OpenAI’s ChatGPT and Codex.

- **Anthropic Claude and Claude Code** helped with pair programming. Commits written with Claude carry a `Co-Authored-By: Claude` trailer. [Claude](https://claude.ai)
- **OpenAI ChatGPT and Codex** were used to help develop and improve HopTown. Codex also helped review and update this README.

Abdullah developed the online robustness features, including seniority-based host election, multi-network signalling, and the MQTT relay fallback.
