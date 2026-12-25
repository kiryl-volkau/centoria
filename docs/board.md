# Boards

A board is the data a world is founded from. It is read once, at the first start of an empty data directory. Editing it later changes nothing in an existing world. The exact type is `Board` in [`server/found.ts`](../server/found.ts).

There are three sources, in this order:

1. a private board named in `config.json`
2. with the part `land`, a board computed from the seed: places on the endless land and the people who live there, in [`server/board/peoples.ts`](../server/board/peoples.ts)
3. the neutral public board with two villages on islands, [`server/board/public.ts`](../server/board/public.ts)

Parts of the engine are chosen beside the board and not in it, see [founding a world](operations.md#founding-a-world).

## Use a private board

Write the same structure as a JSON file outside version control and name it when you prepare a world: `pnpm world valley path/to/board.json`. The same can be written into the `config.json` of its directory before the first start.

```json
{ "port": 8300, "board": "path/to/board.json", "larger": false, "computers": true }
```

A relative path starts at the repository root. The server reads this file and never sends it to the page or to a resident's computer. The Keeper's page does show the world that was founded from it, so treat screenshots as private too. A board that names an unknown place stops the founding with a message and leaves no world behind.

## Fields

| Field | Meaning |
| --- | --- |
| `name`, `seed`, `calendar` | Title for the Keeper, the source of every fixed draw, and days per year, first year and dawn |
| `languages` | Word forms, sounds and script of each language. Three examples are in [`minds/languages.ts`](../minds/languages.ts) |
| `sites` | Position, size, landscape style, and whether people already live there. `bay` opens the shore in one direction, as a bearing in radians. A settled site names its language and the key of its computers. `core` is the radius of gently level ground around the centre and `turned` turns the whole plan from north. `features` adds what not every village keeps: a sparring `ring` (terrace only), a wall to hang weapons on (`arms`, terrace only) and a `raft` with paddles beside the landing |
| `households`, `people` | Who lives in which house, ages, care, character, first memories and what each person carries. `years` may be a fraction for the very young. `parents`, `partners` and `caregivers` name other people of the board, `ties` say how somebody feels about them. A tie may reach another island, and `beenTo` names buildings there that somebody can find again. `look` can name the people somebody comes from. `trade` and `workplace` shape ordinary days, `aim` is a wish of their own at the start. `life` is written to that person in the second person. It must not contain a task |
| `works` | Texts with their editions. Each edition is a separate copy history with its own author, year and language |
| `things` | Extra objects at named places, with texts, locks and keys. `shape`, `material` and `mass` replace the usual ones, such as iron for a forged spear. A weapon in `carries` hangs on the back, ready to be drawn |
| `groups` | Associations with members and possessions. A group with `public: false` is visible to its members and the Keeper only |
| `animals` | Hens, goats, cats and dogs, where they live and whom they follow |
| `graves` | Earlier generations with the year of death |
| `beings` | Bounded nonhuman wardens and creatures. They follow fixed local rules and use no model |
| `prehistory` | Undated or dated claims for the chronicle, marked as recorded, claimed or uncertain. `daysAgo` places what happened lately |
| `maxPopulation` | How many people may live at once before no more children are expected. 48 without it, 220 on endless land. The System panel can change it later, up to 400 |
| `larger` | More unrelated adults, added at founding only when `larger` is true in the configuration |

## Places

Buildings come from the landscape style. `pine` and `terrace` are village layouts, `ruin` is the old site, `forest` and `cliff` are empty land. A place is written as `site.building.spot`, for example `hollin.hall.shelf` or `cair.hall.cabinet`. The available spots are the `anchor` names in `server/found.ts`.
