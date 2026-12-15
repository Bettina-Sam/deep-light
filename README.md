# Deep Light

A 60-second deep-sea horror dive in WebXR, credits included. It runs in the Meta Quest browser, on phones and on laptops. There is no build step: it is plain HTML plus ES modules, with three.js loaded from a CDN.

You are a diver, 812 metres down. Everything that lives here is running from something. Only at the end do you find out what: the seabed you have been standing on all along.

| Time | Scene |
|---|---|
| 0–7 s | Glowing jellyfish, fish, kelp, a whale made of light |
| 7–13 s | The whale stops and looks at you; the dolphin turns into something with teeth; the fish flee |
| 13–20 s | The torch fails, an anglerfish in the dark, the other diver is yanked away. Radio: "Stay quiet. It can hear you." |
| 20–28 s | A shark circles, charges and bites, then senses something below and flees |
| 28–36 s | Kraken tentacles; one coils your wrist, a parasite lands on your hand; the kraken looks at the seabed and flees |
| 36–43 s | The beautiful lie: a breathing reef, a light from above. Radio: "Swim up! We've found you!" |
| 43–57 s | The seabed wakes: an eye opens and locks on, the Leviathan rolls over, the mouth of tooth rings, swallowed |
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
The view is always yours: the world moves, but the camera is never shaken or turned for you. There are no strobes. **EXIT VR** works at any time, and the microphone is never used.

Intense content: sudden scares, total darkness and loud sounds. It is not suitable for anyone with a heart condition, epilepsy or a fear of deep water. Volunteers should be seated or standing still with a spotter, and can take the headset off at any time.
