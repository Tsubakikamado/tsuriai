# Tsuriai 釣り合い

**Plane frame analysis in your browser, with the whole solution worked out by hand.**

![Drawing a frame and running it, a train crossing a viaduct while its bending moments change, a building frame with its envelope and stresses, and a solution by virtual work](docs/tsuriai.gif)

### [Open it in your browser](https://tsubakikamado.github.io/tsuriai/)

Nothing to install and nothing is sent anywhere. It also works offline: download `index.html` and double-click it. English and Spanish.

> [!WARNING]
> Tsuriai is for learning and for checking exercises. **It is not for designing real structures.** It applies no code and checks no sections.

Many programs give you the diagrams. Tsuriai also shows how to get there: it writes out the force method with the numbers of *your* structure.

## What it does

| | |
| --- | --- |
| **Model** | Start from a blank sheet, a template (continuous beam, building frame, truss) or a **DXF** drawing. Box selection, bulk edits, replicate, undo. |
| **Supports** | Choose what each one holds: X, Y, turning, or any mix, at any angle. **Springs** and **settlements**. Hinges anywhere. |
| **Loads** | Forces, moments, line loads, self-weight and **temperature** (even or from one face to the other). |
| **Sections** | 56 IPE, HEA and HEB profiles, rectangles, tubes or your own values, in steel, concrete, timber or aluminium. |
| **Load cases** | Combinations with your own factors, and their **envelope**. No code is applied for you. |
| **Run** | Build the structure, press Run (F5) and the results appear. Any change puts them away. If you prefer, results can follow every change at once. |
| **Results** | Axial force, shear, moment, deflected shape, reactions and **stress**. Point at a bar to read any section. Tables for your spreadsheet, and pictures of any window. |
| **Moving trains** | **Influence lines**, and a train that crosses the bridge while the diagram changes. Finds the worst position and turns it into a load case. |
| **Buckling** | Load factor and shape of the first three modes. |
| **Vibration** | First four natural frequencies and their shapes, with the mass of the bars or also of the loads. |
| **Output** | A log of every run: unknowns, equations, total load against total reaction, and how far apart the two methods are. White or black drawing background. |
| **Is it stable?** | Determinate, indeterminate (and to what degree) or a mechanism. If it is a mechanism, you can see how it moves. |

**The written solution**, ready to print: the released structure, a diagram for each unknown, every δ coefficient bar by bar (with its springs, temperature and settlement), the compatibility equations and the equations of N, V and M. Choose which restraints to release and watch the numbers change while the answer stays the same. It also gives the movement of any joint with a unit load.

Save the model to a file, or copy a link that holds all of it and send an exercise to somebody.

## How exact is it?

There is no mesh. For straight bars of constant section, beam theory has a closed solution, and that is what is used: polynomials, integrated exactly. What is left is the rounding of the computer.

Every structure is solved twice, by methods that share no equations:

1. **Force method with virtual work**, the one you read in the solution.
2. **Direct stiffness matrix**, the one most programs use.

The screen says how many digits they agree to, and warns you if they do not.

Moving trains, buckling and vibration use the stiffness matrix only. Buckling and vibration do not use a mesh of cubic pieces either: each bar has its exact functions, and the Wittrick–Williams count makes sure no mode is missed. Where the axial force changes along a bar, buckling takes it in short stretches.

| Checked against | Result |
| --- | --- |
| Known formulas: simple, fixed, propped and continuous beams, portal frames, trusses, a three-hinged frame | the same |
| [PyNite](https://github.com/JWock82/Pynite) 3.4.0, 120 random frames: reactions, movements, N, V and M | largest difference 1 part in 10¹¹ |
| Published table of 56 rolled profiles: area and inertia | within 0.2 % |
| Known formulas: settlement, temperature, beams on springs, influence lines, two axles on a beam | the same |
| Known formulas: Euler struts and the frequencies of beams | the same to 7 digits |
| An ordinary finite element mesh (numpy, scipy), 40 random frames: buckling and frequencies | within 3 parts in 100 000 |
| Itself: 900 random drawings with sloping supports, hinges and every kind of load | both methods agree and all loads balance |

Run them with `node --test` and `python compare/compare.py` and `python compare/modes.py`.

## What it leaves out

Plane structures only. Straight bars, constant section, elastic material, small movements. Shear deformation and second-order effects are left out, and so are dynamic effects of the train. No slabs or walls.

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
| `src/moving.js` | influence lines and trains |
| `src/modes.js` | buckling and vibration |
| `src/dxf.js` | reads DXF drawings |
| `src/draw.js` | the drawing, as SVG |
| `src/solution.js` | the written solution |
| `src/app.js`, `src/words.js`, `src/icons.js` | the page, its texts and its icons |

Found a wrong number? Open an issue with the link to the structure. That is the most useful report there is.

釣り合い (*tsuriai*) means balance, and in Japanese engineering, equilibrium.

MIT licence.
