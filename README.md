# FPV Website

**English** · [Português](README.pt-BR.md)

**▶ Start here: https://kschiavo-beep.github.io/fpv-minhocao/** · [Minhocão](https://kschiavo-beep.github.io/fpv-minhocao/minhocao.html) · [Paulista](https://kschiavo-beep.github.io/fpv-minhocao/paulista.html) · [Stick guide](https://kschiavo-beep.github.io/fpv-minhocao/controls.html)

An FPV drone simulator over São Paulo's Minhocão (Elevado Presidente João Goulart), rebuilt as a low-poly,
Nintendo-64-flavoured city from the São Paulo city hall's public LiDAR survey. Fly under the viaduct, between the
buildings, past made-up murals on blind walls, and pop all the balloons.

Single HTML file, runs in the browser (three.js). Keyboard, mouse or a real radio (USB gamepad, e.g. an FPV
controller) with Betaflight-style rates and calibration.

![Before and after: LiDAR mesh vs low-poly scene](docs/before-after.jpg)
![Under the viaduct](docs/under-the-viaduct.jpg)

## Controls

| Key | What it does |
| --- | --- |
| Throttle up | take off |
| `V` | switch views: low-poly / mesh / points / mesh + points |
| `T` | camera tilt, in steps |
| `M` | map: click and drag to choose the start point |
| `H` | start point here |
| `R` | restart · `Space` pause |
| **Radio** panel | pick the gamepad, calibrate sticks, rates, camera axis (relative, absolute or steps) |
| **Settings** panel | textures (N64 smooth / pixel), outside ground, balloons (regenerate / auto-regenerate) |

Hit every one of the 150 balloons for a prize.

## Manual: fly on an iPad with a radio it does not recognise (Wi-Fi bridge)

Some radios work on a computer but not on an iPad. The bridge uses the computer to read the radio and sends the sticks to
the iPad over Wi-Fi. Tested with a DJI FPV Remote Controller 3, a Windows PC and an iPad M3.

**You need:** the radio, a data USB cable, a computer with Chrome, and the iPad on the same Wi-Fi (not a guest network).

1. **Computer:** turn the radio on, plug it in and open the
   [bridge page](https://kschiavo-beep.github.io/fpv-minhocao/bridge.html) in Chrome. Move a stick: the bars must move.
   The page shows an 8-character code.
2. **iPad:** open [Minhocão](https://kschiavo-beep.github.io/fpv-minhocao/minhocao.html) or
   [Paulista](https://kschiavo-beep.github.io/fpv-minhocao/paulista.html) and tap **Radio**.
3. Under **Wi-Fi bridge**, type the code and tap **Connect**.
4. Tap **Done**, raise the throttle and fly. Keep the bridge window visible on the computer.

| Problem | What to do |
| --- | --- |
| No bars on the bridge page | move a stick; try another cable (it must carry data) or USB port |
| "Code not found" | each code works once: type the one on the computer now |
| "No answer" | put both devices on the same Wi-Fi, not a guest network |
| "No signal from the computer" | bring the bridge window back to the front |
| Sticks swapped or inverted | **Radio** > **Wizard** > **Start** |
| Throttle does not reach 100% | **Radio** > **Record endpoints**, roll both sticks in full circles, press again |
| Changed map or reloaded the page | connect again with the new code |

If the signal stops for half a second, the simulator acts as if the radio was unplugged (throttle at zero).

**Privacy:** the two pages meet through the public PeerJS server, then talk directly over an encrypted WebRTC channel,
with no relay. Only stick and button positions are sent. The PeerJS server and a Google STUN server see your public IP
address. Code: `bridge.html` (computer) and `bridge.js` (simulator).

## Multiplayer: free flight with friends

Tap **Multiplayer** on either map, then **Host a room**, and send the code or the link. Up to 8 drones per room, all on the
same map, with trails and names. No collisions, and everyone pops their own balloons.

There is no game server: the host's browser passes the positions on, so the room ends when the host leaves. The public
PeerJS server introduces the devices, with no relay, and some networks (such as mobile data) may block the direct link. The
host can see every player's IP address, and players can see the host's, so play with people you trust. Code: `mp.js`.

## Second map: Réveillon na Paulista

**▶ Play: https://kschiavo-beep.github.io/fpv-minhocao/paulista.html** (or the map button at the top right of either page)

New Year's Eve on Avenida Paulista, at night, in the same low-poly style: a deep canyon of lit-up towers, a stage with
LED panels and searchlights, 9,000 people in front of it and fireworks rising from behind the stage, some bursting
above the skyline and some right at rooftop level. No balloons here.

No LiDAR this time: buildings are OpenStreetMap footprints as boxes, and the avenue, bike lane, stage and crowd are
drawn by hand from reference photos taken in 2023 and 2025, not to scale. The world is 2x larger than real life (gravity, thrust and drag scaled to match) and the
towers are taller again. Scripts in `pipeline/paulista/`.

![Murals in eight styles](docs/murals.jpg)
![Balloons and confetti](docs/balloons.jpg)

## How it was made

`pipeline/` holds the Python and JavaScript steps, numbered in order (see `pipeline/README.md`):

- **LiDAR** (PMSP, `MDS_color` tiles, EPSG:31983) cut along the viaduct into a strip and classified: street level,
  sidewalks, viaduct deck, buildings, trees.
- Cross-checked with **OpenStreetMap** and **GeoSampa** (sidewalks, building heights, trees, blocks).
- **Low-poly scene**: straightened buildings and viaduct ("poetic licence"), pillars you can fly between,
  procedural 64 px textures, tree crowns, collision with the deck slab, pillars and crowns.
- **Facade colours** sampled from street-level photos on **Mapillary** (API token read from the
  `MAPILLARY_TOKEN` environment variable, never stored).
- **Murals**: blind walls get silly, made-up Brazilian paintings in eight styles (N64, risograph, linocut, neon,
  lambe-lambe, azulejo, op-art, pop). One wall carries a tribute portrait of Elis Regina, made with an image AI.
- Victory jingle: original chiptune made in code (`pipeline/75_victory_jingle.py`).

The raw LiDAR, Mapillary images and intermediate files (~1 GB) are not in the repository; the scripts download
and rebuild them.

## Credits and licences

- Map data: São Paulo city hall (PMSP) LiDAR survey and GeoSampa · © OpenStreetMap contributors (ODbL).
- Facade colours derived from Mapillary images (CC-BY-SA 4.0).
- Wall paintings are made up. Elis Regina tribute illustration made with an image AI.
- 3D engine: three.js (MIT).
