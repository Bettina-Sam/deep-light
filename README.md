# Deep Light

A 60-second deep-sea horror dive in WebXR, credits included. It runs in the Meta Quest browser, on phones and on laptops. There is no build step: it is plain HTML plus ES modules, with three.js loaded from a CDN.

You are a diver, 812 metres down. Everything that lives here is running from something. Only at the end do you find out what: the seabed you have been standing on all along.

| Time | Scene |
|---|---|
| 0–10 s | Jellyfish light up and a manta ray sweeps past |
| 10–14 s | A parasite crawls onto your hand |
| 14–21 s | Look up as eight tentacles rise. The Kraken emerges in the distance |
| 21–26 s | A great white passes, turns and charges |
| 26–36 s | An anglerfish strikes and the seabed gives way |
| 36–53 s | The Leviathan wakes, opens its eye and rolls over |
| 53–57 s | The outer jaws close. The inner mouth snaps, recoils and strikes again |
| 57–60 s | Credits, then WATCH AGAIN (resets everything) |

A dive gauge on your left wrist shows depth, O2, heartbeat, torch battery, sonar, radio signal and warnings. All of it is a fictional simulation.

## Run it
- **Hosted (needed for Quest and phones):** import this repo on [vercel.com/new](https://vercel.com/new) with the framework preset set to **Other**, then deploy. WebXR and phone tilt only work over https.
- **Locally:** run `python -m http.server 5190`, then open http://localhost:5190.

## Controls
| Device | Look | Move | Interact |
|---|---|---|---|
| Quest | your head | walk, or the left thumbstick; the right thumbstick snap-turns | trigger lights a jellyfish; put the controllers down and touch them with your real hands |
| Phone | move the phone | hold **SWIM** | tap a jellyfish |
| Laptop | drag | WASD / arrow keys | click a jellyfish |

## Rehearsal shortcuts (laptop)
- Keys **1–9** jump to a scene. **R** restarts and **F** goes fullscreen.
- `?t=46` starts at that second.
- `?t=48.6&hold` freezes time at that moment; add `&clean` to hide the gauge and HUD for screenshots.

## Files
`src/core.js` (timeline, renderer, helpers) · `world.js` (the seabed, reef and rocks) · `life.js` (jellies, fish, whale, dolphin) · `predators.js` (angler, diver, shark) · `kraken.js` · `leviathan.js` (eye, lure, maw) · `hud.js` (wrist gauge, torch, credits) · `audio.js` (every sound is synthesised) · `main.js` (input, XR, frame loop).

## Comfort and safety
Impacts shake the camera on laptops and phones unless the device requests reduced motion. In immersive VR the headset controls the view. The simulated fall, creature motion, spatial sounds and supported controller vibrations remain active. **EXIT VR** works at any time.

Intense content: sudden scares, total darkness and loud sounds. It is not suitable for anyone with a heart condition, epilepsy or a fear of deep water. Volunteers should be seated or standing still with a spotter, and can take the headset off at any time.
