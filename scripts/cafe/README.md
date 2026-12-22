# The café

The home page is a real 3D room, drawn with three.js. Everything in it is modelled
by the Python in this folder and lit ahead of time in Blender's Cycles, so a phone
only has to look up the light rather than work it out.

| Step | File | What it does |
| --- | --- | --- |
| 1 | `textures.mjs` | Downloads five CC0 surface scans (parquet, oak, walnut, brick, paving) from [Poly Haven](https://polyhaven.com/license) |
| 2 | `build.py` | Models the room (`room.py`), the espresso machine (`machine.py`) and the street (`street.py`) |
| 3 | `bake.py` | Bakes three separate layers of light: `sky`, `sun` (bounce only) and `lamp` |
| 4 | `pack.py` | Denoises the light, then writes one GLB and nine small lightmaps |
| 5 | `posters.mjs` | Shoots the stills shown while the café loads, and the link-preview image |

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
npx @gltf-transform/cli meshopt work/cafe-raw.glb public/cafe/cafe.glb \
  --level high --quantize-texcoord 16 --quantize-position 14
npm run dev   # then, in another terminal, with Playwright and its Chromium available:
node scripts/cafe/posters.mjs http://localhost:3000
```

Changing any model means running all of it again: baked light is stored per vertex.
Changing a colour, a print or the weather only means editing `src/components/cafe`.

## Changing what it says

- The menu board is drawn from `src/data/experience.ts`.
- The bag on the counter shows the current coffee.
- The A-board outside shows the live Minneapolis weather.
- The shop sign, door and window lettering are in `src/components/cafe/prints.ts`.
