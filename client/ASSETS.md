# Assets and provenance

Everything visible or audible in `client/` is made by the code in `client/src` while the page runs.

| Kind | Where it is made | Origin |
| --- | --- | --- |
| Terrain, water, sky, weather shaders | `src/gfx/terrain.ts`, `water.ts`, `sky.ts`, `weather.ts`, `materials.ts` | Original, written for this project |
| Buildings, their construction stages and cut-away, things, plants | `src/gfx/kit.ts`, `structures.ts`, `models.ts`, `things.ts`, `flora.ts` | Original procedural geometry |
| Fire, embers, smoke, steam, lamp halos, light pools under windows | `src/gfx/effects.ts`, `structures.ts` | Original, drawn from geometry and shaders |
| Gulls, butterflies, fireflies, pollen, blown leaves | `src/gfx/wild.ts` | Original, cosmetic only: not part of the world's record |
| Dressing on buildings: washing lines, flower pots, curtains, rugs, shelves, hanging herbs | `src/gfx/kit.ts` | Original, cosmetic only: nobody can take or use it |
| People, wardens, creatures and their movement | `src/people/body.ts`, `pose.ts`, `acts.ts`, `solve.ts`, `nonhuman.ts` | Original procedural geometry and animation, no motion capture |
| Hens, goats, cats, dogs and their movement | `src/people/animals.ts` | Original procedural geometry and animation |
| Icons, portraits, sign-in landscape | `src/ui/dom.ts`, `src/ui/entry.ts` | Original vector drawing |
| Sounds of nature, places, work, animals and gifts | `src/audio/clay.ts`, `materials.ts`, `scape.ts`, `life.ts`, `deeps.ts`, `beyond.ts` | Original synthesis in the browser, no recordings |
| Speech | `/api/voice/:id` | Bytes from the local server, only when it can synthesise them |
| Type | Georgia and system fonts | Installed on the visitor's computer, not distributed |

No image, model, font or recording file is shipped. `docs/art/village.png` was used only as a mood reference and is not part of the page.

The page requests nothing from another host, so it works offline as long as the local server runs. Without a voice the captions remain. Without audio permission the world is silent. Without WebGL the page says that it cannot draw the world.

Runtime library: Babylon.js core (Apache-2.0), bundled by Vite into `client/dist`.
