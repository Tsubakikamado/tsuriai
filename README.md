# Tsuriai 釣り合い

**Structural analysis in 2D and 3D in your browser: frames with the whole solution worked out by hand, and slabs and walls with finite elements.**

![Drawing a frame, copying it in depth and running it in 3D, a building with its stresses in colour on the bars, its deflected shape and its buckling shape, its steel check, a building with slabs and walls, the same one shaken by an earthquake, a frame pushed until it falls as its plastic hinges open, a train crossing a viaduct while its bending moments change, a concrete section that follows the mouse, and the calculation report](docs/tsuriai.gif)

### [Open it in your browser](https://tsubakikamado.github.io/tsuriai/)

**Manual:** [English](docs/manual.en.md), [español](docs/manual.es.md). It is also in the program: press F1.

**Solved exercises:** [English](https://tsubakikamado.github.io/tsuriai/exercises/), [español](https://tsubakikamado.github.io/tsuriai/ejercicios/). Each one opens in the program, so you can change the numbers.

Nothing to install and nothing is sent anywhere. It also works offline: download `index.html` and double-click it. English and Spanish.

> [!WARNING]
> Tsuriai is for learning and for checking exercises. **It is not for designing real structures.** Concrete and steel are checked with the laws of EN 1992-1-1:2004 and EN 1993-1-1:2005 and the factors you enter. Nothing else is checked.

Many programs give you the diagrams. Tsuriai also shows how to get there: it writes out the force method with the numbers of *your* structure.

## What it does

| | |
| --- | --- |
| **Model** | In the plane or in **space**. Start from a blank sheet, a template (continuous beam, frame, truss, 3D building, lattice tower) or a **DXF** drawing. Turn a flat frame into 3D and copy it in depth. |
| **3D views** | Bars with the real shape of their section, drawn by the graphics card. Turn the model freely, or click a face of the cube. Draw on any plane. |
| **Slabs and walls** | Click three or four corners, or fill every bay of a storey at once. Openings, supports along each side, loads per square metre that can grow with depth, and slabs on the ground. Beams, columns and walls are joined wherever they touch, and beams can hang from the slab and work with it as a T. Moments, shears, in-plane forces and deflection in colour, the moments the steel has to resist, and the cm² per metre if you enter the strengths. |
| **Shear and punching of slabs** | Shear without links at every point of the slab, in colour. Punching after EN 1992-1-1:2004, 6.4, rafts included: the perimeter of every column drawn on its slab, without edges and openings, with the moments of the analysis or the fixed factors. It tells you if the slab holds on its own, how many links it needs, or that it is too thin. |
| **Second order** | **P-Delta**, with the exact functions of a bent bar under axial force. Out of plumb and bow of the bars, in the direction you choose. It tells you if the structure buckles under its loads. |
| **Beam theory** | **Timoshenko** (with shear deformation) or Euler–Bernoulli (without). One click to compare. |
| **Supports** | Choose what each one holds: every movement and every rotation on its own, or any mix. **Springs** and **settlements**. Hinges anywhere. |
| **Loads** | Forces, moments, line loads, self-weight and **temperature** (even or from one face to the other). |
| **Concrete sections** | Plain, reinforced or **prestressed**: rectangle, T, I, box, round, hollow or any shape given by its widths. Enter the materials, the bars and the tendons. It gives the N–M diagram, bending both ways, neutral axis, steel needed, shear, service stresses, cracking and the moment–curvature diagram. The drawing follows every change, and you can drag the rows of bars and the edges. |
| **Slender columns** | Slenderness of every compressed concrete bar and its limit, and the model column of EN 1992-1-1:2004 (5.8.6): what the section gives against what the axial force asks for once the column has moved. |
| **Prestress** | Straight or parabolic tendons in each bar, with their forces from the restraints. You enter the stress after losses. |
| **Concrete check** | Every concrete bar against its forces, in colour and in a table: how much of its strength is used, where and in which combination. |
| **Steel check** | EN 1993-1-1:2005: class of the section, strength with both moments, axial force and shear, buckling about both axes and **lateral-torsional buckling**, bar by bar and in colour. You enter the yield strength, the partial factors and the buckling lengths. |
| **Ties** | Bars that only pull. Slack ones are found and left out, also in second order. |
| **Sections** | 56 IPE, HEA and HEB profiles, rectangles, round and box tubes, or your own values, in steel, concrete, timber or aluminium. |
| **Load combinations** | You write them, in a table like a spreadsheet, or let the program put them together from **your own** γ and ψ factors (ultimate, characteristic, frequent, quasi-permanent, seismic). Mark the loads that never act together, such as wind from each side. You choose which ones enter the **envelope**. None come filled in, and no code is applied for you. |
| **Run** | Build the structure, press Run (F5) and the results appear. Any change puts them away. If you prefer, results can follow every change at once. |
| **Results** | Axial force, shear and moment both ways, torsion, deflected shape, reactions and **stress**, in colour on the surface of the bars. Point at a bar to read any section. Tables for your spreadsheet, and pictures of any window. |
| **Moving trains** | **Influence lines**, and a train that crosses the bridge while the diagram changes. Finds the worst position and turns it into a load case. |
| **Rigid floors** | Tick a level and its joints move across as a single body: two shifts and a turn. Solved by both methods, like everything else. |
| **Earthquakes** | **Response spectrum**, in either direction. Write the numbers of the EN 1998-1 curve or paste your own table, and say how much of each load has mass. It gives the periods, the mass each mode moves, the base shear and the **drift** of each storey, with accidental eccentricity if you want it, and adds up the modes with **CQC** or SRSS. The result joins your combinations with both signs. |
| **Buckling** | Load factor and shape of the first three modes, slabs and walls included. |
| **Vibration** | First four natural frequencies and their shapes, with the mass of the bars or also of the loads. |
| **Output** | A log of every run: unknowns, equations, total load against total reaction, and how far apart the two methods are. Light or dark drawing background. |
| **Earthquakes in time** | Open an **accelerogram** (PEER, ESM, K-NET or plain columns) or make an artificial one that follows your spectrum, and watch the building move at real speed, with the graph of any joint or of the base shear. The largest values join your combinations. |
| **Steel connections** | EN 1993-1-8 by components: bolted end plates to the flange of a column, and base plates. What each row of bolts takes and what limits it, the initial stiffness, rigid or not, and the lightest one that passes. |
| **Finding sizes** | The lightest steel profiles that pass, with limits for sag and drift if you want them. The bars and links concrete beams need along their length, drawn on them and with a proposal of bars, and their sag and crack width once cracked and with creep. |
| **Foundations** | Isolated footings at the supports: pressure on the ground, sliding, bending, shear and punching, and the smallest size that passes, found for you. Beams on elastic ground that can lift, solved with their exact equation, and piles with ground at their sides. |
| **Plastic hinges (pushover)** | Some loads stay and others grow until the structure falls: the loads of a load case, or a sideways push with the shape of the main mode. Hinges open anywhere along the bars, in steel and in concrete, with the axial force counted. You get the order of the hinges, the capacity curve, and the movement an earthquake would ask for (N2 method). Plastic collapse exercises come out exact. |
| **BIM** | Writes the structure as IFC4, with solids, sections, materials and storeys. Reads beams, columns, slabs and walls from IFC2x3 and IFC4 files, such as those of Revit, and takes the beams to the axes of the columns. |
| **Quantities** | Pieces, length, volume, weight and surface of every section, slab and footing. |
| **OpenSees** | One click writes the structure as a Python script for OpenSees, with the movements it should give. Run it and it tells you the largest difference: you do not have to take our word for it. |
| **Model review** | Finds joints that almost touch, bars that cross or pass over a joint without being joined, bars drawn twice, and loads that count twice or not at all. Most are put right with one click. |
| **Report** | A calculation report ready to print: basis, geometry, sections, loads, combinations, spectra and modes, reactions, diagrams, movements, stress and concrete check. |
| **Is it stable?** | Determinate, indeterminate (and to what degree) or a mechanism. If it is a mechanism, you can see how it moves. |

![The earthquake window: the spectrum, with the periods of the structure on it, the mass that moves and the base shear](docs/img/en-sismo.webp)

**The written solution**, ready to print: the released structure, a diagram for each unknown, every δ coefficient bar by bar (with its springs, temperature and settlement), the compatibility equations and the equations of the internal forces. Choose which restraints to release and watch the numbers change while the answer stays the same. It also gives the movement of any joint with a unit load.

Save the model to a file, or copy a link that holds all of it and send an exercise to somebody.

## How exact is it?

Bars have no mesh. For straight bars of constant section, beam theory has a closed solution, with shear deformation or without it, and that is what is used: polynomials, integrated exactly. What is left is the rounding of the computer.

Every structure is solved twice, by methods that share no equations:

1. **Force method with virtual work**, the one you read in the solution.
2. **Direct stiffness matrix**, the one most programs use.

The screen says how many digits they agree to, and warns you if they do not. Large structures (from about a hundred bars in 3D) are solved with the stiffness matrix only, and the log says so.

Slabs and walls do need a mesh, because there is no closed solution for them: four-node finite elements with bending and shear (MITC4) and, in their own plane, corners that turn, so that a beam can be fixed into a wall. Bars keep their exact formulas and are only cut where the mesh touches them. The residual of the system is on the screen, and you choose the size of the elements.

Moving trains, second order, buckling, vibration and earthquakes use the stiffness matrix only. In second order each stretch of bar is solved with a power series summed to the last digits, and the axial forces are found by repeating. Buckling and vibration do not use a mesh of cubic pieces either: each bar has its exact functions, and the Wittrick–Williams count makes sure no mode is missed. Where the axial force changes along a bar, buckling takes it in short stretches.

| Checked against | Result |
| --- | --- |
| Known formulas: simple, fixed, propped and continuous beams, portal frames, trusses, a three-hinged frame | the same |
| Known formulas with shear: cantilever, simple and propped beams, settlement, buckling load, frequencies | the same |
| [PyNite](https://github.com/JWock82/Pynite) 3.4.0, 120 random plane frames, without shear: reactions, movements and internal forces | largest difference 1 part in 10¹¹ |
| The same, 60 random frames in space | largest difference 1 part in 10¹⁰ |
| Published table of 56 rolled profiles: area and both inertias | within 0.2 % |
| The same table: torsion constant | within about 4 %; there is no single formula for it |
| Known formulas: settlement, temperature, beams on springs, influence lines, two axles on a beam | the same |
| Known formulas: Euler struts and the frequencies of beams | the same to 7 digits |
| An ordinary finite element mesh (numpy, scipy), 40 plane and 14 space frames: buckling and frequencies | within 6 parts in 100 000 |
| [concreteproperties](https://github.com/robbievanleeuwen/concrete-properties) 0.8, 60 random concrete sections, reinforced and prestressed, some bent both ways: strength | within 3 parts in 10 000 |
| The same, 24 cracked sections: stresses in steel and concrete | within 6 parts in 10 000 |
| Known formulas in second order: cantilever and pressed beam, tie with a line load, buckling limit with and without shear | the same |
| An ordinary finite element mesh, 24 pieces in each bar, 14 space frames in second order: movements and moments | within 7 parts in 100 000 |
| Known formulas: a mass on a cantilever and two equal storeys under a spectrum; a rigid floor on two columns | the same |
| Response spectrum worked out again with numpy and scipy, 5 buildings of up to 8 storeys, with and without rigid floors: periods, mass, base shear, movements and forces | within 4 parts in 100 000; with rigid floors, 1 part in 10¹² |
| The coupled equations solved step by step with numpy, without modes, 3 buildings of up to 6 storeys under an accelerogram: the whole history of the roof and the largest forces | movement and forces within 2 parts in 10 000, acceleration within 2 parts in 1000 |
| Two published end-plate joints worked out by hand (IPE 220 on HEB 140, and 533 × 210 UB on 254 × 254 UC) | moment 0.3 %, stiffness 0.5 %, bolt rows 1 % |
| IfcOpenShell: the IFC files that are written, against the rules of the schema | no errors |
| Beams on elastic ground: Hetényi's formulas for a long beam and for a pile pushed at its head, and a stiff block that lifts | 9 digits |
| Plastic collapse: the formulas of the books, and a linear program (scipy) that looks for the largest load any balanced set of forces can carry, for four steel and concrete frames in 2D and 3D | collapse load within 2 parts in a million |
| OpenSees, with hinges at the bar ends: the whole push of a two-storey frame | 0.05 % |
| Published tables of rolled profiles: plastic moduli and warping constant | within 0.6 % |
| Two published SOFiSTiK benchmarks (DCE-EN15 and DCE-EN29): critical moment, slendernesses and strengths | within 0.3 % |
| Known formulas: concrete block of a rectangle, cracked section, prestressed beams of one and two spans | the same |
| Published tables: square slabs, simply supported and clamped, deflection and moment | within 1 % with 12 × 12 elements |
| Cook’s tapered panel; a wall as a deep cantilever; a retaining wall under earth; a slab on springs | within 2 % |
| [OpenSees](https://opensees.berkeley.edu/), two slabs on columns, with and without beams: movements, reactions and periods | within 2 parts in 1000 |
| The same with a wall, which uses another element in its plane: movements | 0.6 % with elements of 0.5 m, 0.3 % with 0.125 m |
| Theory of composite sections: a beam that hangs from a slab, as a T | within 2 % with elements of 0.5 m |
| OpenSees, a slab with hanging beams: movements, reactions and periods | within 0.4 % |
| Euler: a wall that stands on its own, and a square plate pressed in one direction (buckling); the same wall in second order | within 1 %; the plate, 1.5 % with elements of 1/8 of its side |
| A strip of slab that lifts from the ground, against the exact beam; the shear of a slab at d from its support | 2 %; the same |
| OpenSees again, with the script that the program itself writes: 20 examples, and 210 random structures with hinges, springs, sloping and sinking supports, rigid floors, temperature and slabs (`compare/random.js`): movements | bars, within 3 parts in a million; with slabs and walls, within 1.5 %, and another shell element |
| A published punching example ([The Concrete Centre](https://www.concretecentre.com/), 3.4.10): stresses, strength, links and outer perimeter | within 2 % |
| Itself: 900 random drawings with sloping supports, hinges and every kind of load | both methods agree and all loads balance |

Run them with `node --test` and the scripts in `compare/`.

### Does shear deformation matter?

In a concrete beam 0.6 m deep, simply supported and with a uniform load, counting it raises the deflection at the centre by 1 % with a span of 8 m, 5 % with 4 m, 21 % with 2 m and 83 % with 1 m. It is on by default, and you can switch it off in *Define*. Even so, a beam as deep as it is long is not really a beam: plane sections still stay plane in Timoshenko's theory.

## What it leaves out

Straight bars, constant section, elastic material, small rotations. Warping in torsion, lateral-torsional buckling and dynamic effects of the train are left out. Moving trains, influence lines and earthquakes are first order. An earthquake has its mass at the joints and moves it only across: no vertical part, and with an accelerogram the structure stays elastic. Rigid floors have no weight and do not bend. Loads and supports act on the axis of the bars. In steel: no torsion, shear buckling or concentrated loads. In concrete: no torsion check, slender columns only in one plane, no prestress losses, and shear only in the direction of the depth. With slabs or walls: no trains, and punching only at columns.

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
| `src/concrete.js`, `src/checks.js` | concrete sections, and their check along the bars |
| `src/edit.js` | the model: changes, load cases, files, links, templates |
| `src/shells.js`, `src/sparse.js` | slabs and walls: the mesh, the elements, and the solver for large systems |
| `src/punch.js` | punching of slabs on columns after EN 1992-1-1 |
| `src/moving.js` | influence lines and trains |
| `src/second.js` | second order |
| `src/stable.js` | buckling and second order with slabs and walls |
| `src/modes.js` | buckling and vibration |
| `src/steel.js` | steel bars after EN 1993-1-1 |
| `src/ties.js` | bars that only pull |
| `src/design.js` | the lightest profiles and the steel of beams |
| `src/joint.js` | bolted steel joints by components |
| `src/footing.js` | isolated footings |
| `src/opensees.js`, `src/review.js` | the script for OpenSees, and the review of the drawing |
| `src/ifc.js` | reads and writes IFC |
| `src/push.js` | plastic hinges and the capacity curve |
| `src/quake.js`, `src/record.js` | earthquakes by response spectrum and in time, and accelerograms |
| `src/dxf.js` | reads DXF drawings |
| `src/draw.js`, `src/draw3.js` | the drawing, as SVG, in the plane and in space |
| `src/solid.js` | the solid bars under the drawing, with WebGL and no libraries |
| `src/concreteview.js` | the drawings of the concrete section window |
| `src/solution.js` | the written solution |
| `scripts/exercises.mjs` | the pages of solved exercises, written with the same engine |
| `docs/manual.*.md` | the manual, for GitHub and for the program |
| `src/app.js`, `src/words.js`, `src/icons.js` | the page, its texts and its icons |

Found a wrong number? Open an issue with the link to the structure. That is the most useful report there is.

釣り合い (*tsuriai*) means balance, and in Japanese engineering, equilibrium.

MIT licence. The lettering of the drawings is made from [D-DIN](https://www.datto.com/fonts/d-din), by Datto, under the SIL Open Font License 1.1 (`src/fonts/OFL.txt`).
