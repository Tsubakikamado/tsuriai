# Tsuriai 釣り合い

**Plane frame analysis in your browser, with the whole solution worked out by hand.**

![A building frame from a template, its combinations and envelope, and the solution of a portal frame by virtual work](docs/tsuriai.gif)

### [Open it in your browser](https://tsubakikamado.github.io/tsuriai/)

Nothing to install and nothing is sent anywhere. It also works offline: download `index.html` and double-click it. English and Spanish.

> [!WARNING]
> Tsuriai is for learning and for checking exercises. **It is not for designing real structures.** It applies no code, checks no sections and knows nothing about buckling.

Many programs give you the diagrams. Tsuriai also shows how to get there: it writes out the force method with the numbers of *your* structure.

## What it does

**Model.** Draw bars, supports, hinges and loads, or start from a template: continuous beam, building frame or truss of the size you ask for. Select with a box, change many bars at once, replicate, undo. A model tree, a properties panel and two windows that can show different things.

**Sections.** 56 IPE, HEA and HEB profiles, rectangles, tubes, or your own values. Steel, concrete, timber and aluminium, with self-weight if you want it.

**Load cases, combinations and envelopes.** You set the factors. No code is applied for you.

**Results.** Axial force, shear, bending moment, deflected shape and reactions. Point at a bar to read any section. Tables you can copy to a spreadsheet or save as CSV.

**Is it stable?** It says whether the structure is determinate, indeterminate (and to what degree) or a mechanism. A mechanism moves on screen, so you can see what is missing.

**The written solution**, ready to print: the released structure, a diagram for each unknown, every δ coefficient bar by bar, the compatibility equations and the equations of N, V and M. Choose which restraints to release and watch the numbers change while the answer stays the same. It also gives the movement of any joint with a unit load.

Save the model to a file, or copy a link that holds all of it and send an exercise to somebody.

## How exact is it?

There is no mesh. For straight bars of constant section, beam theory has a closed solution, and that is what is used: polynomials, integrated exactly. What is left is the rounding of the computer.

Every structure is solved twice, by methods that share no equations:

1. **Force method with virtual work**, the one you read in the solution.
2. **Direct stiffness matrix**, the one most programs use.

The screen says how many digits they agree to, and warns you if they do not.

| Checked against | Result |
| --- | --- |
| Known formulas: simple, fixed, propped and continuous beams, portal frames, trusses, a three-hinged frame | the same |
| [PyNite](https://github.com/JWock82/Pynite) 3.4.0, 120 random frames: reactions, movements, N, V and M | largest difference 1 part in 10¹¹ |
| Published table of 56 rolled profiles: area and inertia | within 0.2 % |
| Itself: 900 random drawings with sloping supports, hinges and every kind of load | both methods agree and all loads balance |

Run them with `node --test` and `python compare/compare.py`.

## What it leaves out

Plane structures only. Straight bars, constant section, elastic material, small movements. Shear deformation is ignored. No settlement, temperature, springs or buckling, and no slabs or walls.

## Working on it

No dependencies. The page is built from `src/` into a single `index.html`:

```
node scripts/build.mjs
node --test
```

| File | What it holds |
| --- | --- |
| `src/core.js` | both methods, no page needed |
| `src/sections.js` | profiles and materials |
| `src/edit.js` | the model: changes, load cases, files, links, templates |
| `src/draw.js` | the drawing, as SVG |
| `src/solution.js` | the written solution |
| `src/app.js`, `src/words.js` | the page and its texts |

Found a wrong number? Open an issue with the link to the structure. That is the most useful report there is.

釣り合い (*tsuriai*) means balance, and in Japanese engineering, equilibrium.

MIT licence.
