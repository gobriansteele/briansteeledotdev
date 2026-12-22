# The café

The home page is a real 3D room, drawn with three.js. Everything in it is modelled
by the Python in this folder and lit ahead of time in Blender's Cycles, so a phone
only has to look up the light rather than work it out.

| Step | File | What it does |
| --- | --- | --- |
| 1 | `textures.mjs` | Downloads five CC0 surface scans (parquet, oak, walnut, brick, paving) from [Poly Haven](https://polyhaven.com/license) |
| 2 | `build.py` | Models the room (`room.py`), its booths, tables and armchairs (`furniture.py`), the espresso machine (`machine.py`), its shopfront and the skyline (`street.py`), and the neighbourhood over the road (`block.py`) |
| 3 | `bake.py` | Bakes three separate layers of light: `sky`, `sun` (bounce only) and `lamp`. What's in the planters changes with the season, so it's baked apart and shades nothing else. The neighbourhood is too big for live shadows, so its `sun` holds the direct light too |
| 4 | `pack.py` | Denoises the light, then writes one GLB and twelve small lightmaps |
| 5 | `posters.mjs` | Shoots the stills shown while the café loads, for summer, fall and winter, and the link-preview image |

Because the layers are separate, the page can mix them live. Evening is `lamp` up and
`sky` down. A grey day is no `sun`. The direct sun, its shadows, the weather, the
season and everything that moves are done in the browser (`src/components/cafe`).

## Rebuilding

You need Python 3.13 with `bpy`, `numpy`, `scipy`, `pillow`, `oidn` and `tbb`. From
the repository root, with `work/` anywhere outside it:

```sh
python scripts/cafe/build.py work/cafe.blend
python scripts/cafe/bake.py work/cafe.blend work x uv
scripts/cafe/bake.sh python work/cafe.blend work draft   # about 3 minutes; `final` is much longer
python scripts/cafe/pack.py work/cafe.blend work public/cafe
npx @gltf-transform/cli meshopt work/cafe-raw.glb work/cafe.glb \
  --level high --quantize-texcoord 16 --quantize-position 14
gzip -9nc work/cafe.glb > public/cafe/cafe.glb.gz
npm run dev   # then, in another terminal, with Playwright and its Chromium available:
node scripts/cafe/posters.mjs http://localhost:3000
```

Changing any model means running all of it again: baked light is stored per vertex.
Changing a colour, a print or the weather only means editing `src/components/cafe`.

## The neighbourhood

The café is on a corner, at the river end of a side street. `block.py` lays out both
streets, and `src/components/cafe/block.ts` draws what has to be live: the rooms and
shops behind the glass, the paint on the road and the traffic lights.

- The morning sun reaches the café across the crossing. Keep the diner on the far corner
  under about 6.2 m, and what's behind it under 9 m. Any taller and the pavement outside
  the door is part live sun, part baked shade, and you can see the join.
- The bar's view downtown looks over the end of the side street. Keep the river wall
  under half a metre, and nothing as tall as a bench beyond y = 9, or it will stand in
  the way.
- The shops' names are painted in `prints.ts`, in the order `block.py` hangs them.
- Street trees grow in the page, so their places are listed twice: `streetTrees` in
  `block.ts`, and `TREES` in `block.py` for the grates.

## Seasons and weather

The season follows the trees in Minneapolis, not the equinox. The dates are in
`src/lib/season.ts`: spring from April 15, summer from June 1, fall from September 20
and winter from November 10. Spring and summer are green, fall turns and drops its
leaves, and winter is bare. If it snows while the trees are green, they lose their
leaves until it melts.

The weather is live from Open-Meteo, with the National Weather Service standing in
when it won't answer (`src/app/api/weather/route.ts`). An open page looks again every
15 minutes. Snow on the ground follows the measured depth when there is one.

To see any day of the year, ask for it:

```
/?season=fall
/?season=winter&sky=snowing&temp=18
/?season=spring&sky=raining&temp=48&snow=0
```

`sky` is one of `clear`, `partly cloudy`, `overcast`, `foggy`, `drizzling`, `raining`,
`snowing` or `storming`, and `snow` is centimetres on the ground.

The flat painting, which stands in where 3D can't run, has its own window. Fall and
winter are painted over the glass by `scripts/window-seasons.py`.

## Changing what it says

- The menu board is drawn from `src/data/experience.ts`.
- The bag on the counter shows the current coffee.
- The A-board outside shows the live Minneapolis weather.
- The shop sign, door and window lettering, and the signs over the road, are in `src/components/cafe/prints.ts`.
