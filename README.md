# Deep Light

A deep-sea horror dive (about two minutes, then credits) in WebXR. It runs in the Meta Quest browser, on phones and on laptops, from a single HTML file with no build step.

You are a diver, 812 metres down. It starts with glowing jellyfish and a whale made of light. Then your torch fails, and things come out of the dark: an anglerfish, a shark that goes for a bite, a kraken, a reef that looks like rescue, a voice on the radio telling you to swim up, and the eye. Every attack turns to find your face.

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
- Keys **1–9** and **0** jump to a scene. **R** restarts and **F** goes fullscreen.
- `?t=52` starts at the shark.
- `?t=58.7&hold` freezes time at that moment, which is useful for screenshots.

## Safety
Intense content: sudden scares, total darkness and loud sounds. It is not suitable for anyone with a heart condition, epilepsy or a fear of deep water. Volunteers should be seated or standing still with a spotter, and can take the headset off at any time.
