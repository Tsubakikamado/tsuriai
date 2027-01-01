# Tsuriai manual

[Español](manual.es.md)

## Before you start

Tsuriai works out structures in 2D and 3D: beams, frames, trusses, and buildings with slabs and walls. It runs in the browser. There is nothing to install and your model does not leave your computer.

> **For teaching.** It is for learning and for checking exercises. Do not use it to design structures that will be built.

This manual is also inside the program: press **F1**. It opens at the part about what you are doing, and you can keep working with it in view.

## Your first beam

A 6 m beam with 10 kN/m. It takes five minutes and shows you the whole path.

![The beam once it is solved, with its bending moments](img/en-viga.webp)

1. Press **New**, choose **Blank** in the plane (2D) and press OK. The **Bar** tool is already chosen.
2. Click a point of the grid, move the mouse to the right until it reads **6 m** and click again. Press **Esc** to finish.
3. Press **Support**. Above the drawing, choose the triangle (**Pin**) and click the left end. Choose the triangle on wheels (**Roller**) and click the right end.
4. Press **Line load**, leave 10 kN/m downwards and click the bar.
5. Press **Run** or **F5**.

You should get:

| Result | Value | By hand |
| --- | --- | --- |
| Reaction at each support | 30 kN | q·L/2 |
| Largest moment, at the centre | 45 kN·m | q·L²/8 |
| Deflection at the centre (IPE 300) | 9.88 mm | 5·q·L⁴/384·E·I, plus a little from shear |

Move the mouse along the bar to read the forces and the deflection at any point. To read the whole calculation, press **Solution**, the button of the sheet with a δ.

## The window

![Parts of the window](img/en-ventana.webp)

- **Toolbars**, at the top: the first has the files, **Run** and the views of the results; the second, what you need to draw, load and define. Leave the mouse on a button to see its name. If you would rather read them, tick **View > Text on the buttons**.
- **Tabs**, at the bottom: Model, Combinations, Concrete and Report. On a phone there is one for each step, and each one shows its tools.
- **Options bar**, under the tools: what the tool in your hand is about to place, such as the value of a load.
- **Model**, on the left: a tree with load cases, combinations, sections, slabs and floors. A click chooses what is shown; a double click edits it. Press a section to select all its bars.
- **Two drawing windows**: each one shows what you choose in its header. The one with the blue header is active, and it is the one that changes when you press a result. The square button enlarges it and the camera saves a picture.
- **Properties**, on the right: the data of whatever is selected.
- **Tables**, at the bottom: the results in numbers. The first tab, **Output**, is the log of each run.

Drag the edge of a panel to change its size. In **View** you can choose what is drawn, and a dark background.

If you cannot find something, press **Ctrl + K** and type what you want to do.

## Drawing the model

**Bars.** With **Bar**, each click places a point and the next bar starts from the last one. Finish with **Esc**. Points fall on the grid, and you change its spacing at the bottom, in **Grid**. If you click in the middle of a bar, a joint is made there and the bars are connected.

Two bars that cross without a joint at the crossing **are not connected**. To connect them, click the crossing while you draw the second one.

**Selecting.** Click a joint or a bar. Hold **Shift** to add more. Drag from an empty place to draw a box. You can also drag a joint to move it, or type its coordinates in Properties.

**Supports.** Choose one of the usual ones, or tick what it holds: X, Y and rotation in 2D; the three movements and the three rotations in 3D. You can slope it in Properties.

**Hinges.** Click a joint to hinge every bar that meets there. To release only one, select the bar and tick **Hinge at A** or **at B**.

**Sections.** In **Sections** you add IPE, HEA and HEB profiles, rectangles, tubes, boxes or one with your own values. To change the section of a bar, select it and choose another in Properties. If you select several, they all change.

**Ties.** Tick **Only works in tension** in the properties of the bar. If it is compressed it goes slack, and the program solves again without it until everything agrees. The slack ones are drawn dashed.

**Replicate.** Select some bars and press **Replicate** to copy them with their supports and loads.

**From a drawing.** **File > Import DXF** reads lines and polylines, up to 300. Arcs and text are left out.

## Working in 3D

Start with **New**, in space (3D), or turn a flat model with **Change to 3D**.

![A 3D building with its stresses in colour](img/en-tensiones.webp)

- **Turn:** drag with the right button. **Move:** with the middle button. **Zoom:** with the wheel. On a phone, one finger turns, and two zoom and move.
- **Cube:** press a face to see the model from the front, from above or from the side. The house goes back to the 3D view.
- **Work plane:** when you draw, points fall on this plane. Choose XY, XZ or YZ and its position. **−** and **+** jump from one level to the next.
- **From the plane into space:** draw a frame, select it all with **Ctrl + A** and press **Replicate**. With a spacing in Z and **Join each joint to its copy**, the cross beams are made too.
- **Rigid floors:** in **Floors** you tick the levels whose joints move across as a single body. Use it when a slab ties the beams together. It works in 2D too.
- **Section angle:** in the properties of the bar, to lay a profile on its side.
- **Solids or lines:** the last button next to the cube changes between solid sections and lines.

In level bars, the depth of the section is vertical.

### Slabs and walls

![A building with slabs and walls, with the moments of the slabs in colour](img/en-losas.webp)

- **Drawing:** with **Slab or wall**, click three or four corners. If it is level it is a slab, and if not, a wall. With three corners, finish with **Enter** or a click on the first one.
- **All at once:** if the beams are already there, choose the XZ plane at the height of the storey and press **Fill the bays**. It makes a slab in every gap with three or four sides.
- **Types:** in **Slab and wall types** you set the thickness and the material.
- **Loads:** **Load on slab** adds kN/m² where you click. In Properties you can give one value at the bottom and another at the top, for the push of earth or water. A positive perpendicular load goes towards +Z on walls parallel to X, and towards +X on those parallel to Z.
- **Supports:** in Properties you choose the one of each side: free, pinned or fixed. For a slab on the ground, type the **subgrade modulus**.
- **Hanging beams:** when you fill a storey, **Hang the beams** lowers them to their place. Concrete ones end up level with the top of the slab, and steel ones under it. In the properties of the bar you change it in **Against the slab**.
- **Openings:** doors and windows in walls, and gaps in slabs, only in pieces with four sides.

Whatever touches is connected: the beams that run under a slab, the walls that reach it and the bars that end at its edge. The corners do not have to match.

The program cuts them into finite elements. Change their size in **Elements up to**: smaller pieces give a more exact result and take longer. Run it again with half the size and see whether it changes.

## Loads and combinations

**Placing loads.** Choose **Force**, **Line load** or **Moment**, type the value and click. A force goes on a joint or on any point of a bar. They go into the load case that is chosen.

**Fine tuning.** Select the bar and change the value at each end, the direction or the position in Properties. **Temperature** is there too: the mean change, and the difference between the bottom and the top face.

**Springs and settlements.** They are in the properties of the joint. Springs go in the free directions, and settlements in the held ones.

**Load cases.** Keep loads apart by where they come from: dead, live, wind. In **Load cases**, type 1 in **Self-weight** for the one that should include it.

### Combinations

You define them, in the **Combinations** tab. A new model brings none, and until there are some the results are shown for each load case.

![The combinations page](img/en-combinaciones.webp)

- Each row is a combination and each column, a load case. Press **New combination** and write the factors; an empty box is 0.
- The name is optional. Without one, it is called by its sum: “1.2 G + 1.6 Q”.
- **Enter** goes down a row. You can also paste a block from a spreadsheet.
- **In the envelope** decides whether that combination counts in the largest and smallest values. The **Envelope** appears when two or more are ticked.

**Make them with my factors** puts many together at once. Say whether each load case is permanent or variable, write your γ and ψ, and choose ULS, SLS characteristic, frequent or quasi-permanent. The boxes come empty and the program remembers yours for next time. If you ask for ULS and SLS together, the SLS ones stay out of the envelope. If two loads cannot act together, such as wind from one side and from the other, give them the same letter in **Group**.

**Live load on alternate spans**, in the **Load cases** window, shares out a load between two load cases, one span loaded and the next one not, and swaps them from one storey to the next. Each of your combinations that has it becomes three.

The program applies no code. Look through the list and delete the combinations that make no sense.

At the top, **Results for** chooses the load case or combination you are looking at.

### Earthquake

![The earthquake window, with the spectrum and the modes of the structure](img/en-sismo.webp)

In **Earthquake** you add one in X or in Z. Each one is another load case.

- **Spectrum.** Choose the shape of EN 1998-1, design or elastic, and write its numbers, or paste your own table of periods and accelerations. **Fill in the ground with** sets S and the periods that code recommends; your national annex may give others.
- **Mass.** Say how much of each load case has mass, for example 1 of the dead load and 0.3 of the live load. What pushes down counts. It is gathered at the joints and only moves across.
- **Eccentricity.** With rigid floors in 3D, it twists each storey by its force times that part of its width. This is the accidental eccentricity.
- **Sum of modes.** CQC allows for two similar modes going together. SRSS takes them apart.

**With an accelerogram.** In **Type**, choose **Accelerogram** to work out the earthquake in time:

- **Open a file** reads those from PEER (.AT2), ESM (.ASC) and K-NET. A text with one column of accelerations, or two with time and acceleration, also works.
- **Make an artificial one** produces a record whose spectrum follows the elastic one of EN 1998-1 with your values. Each time you press it you get a different one.
- **Multiply by** scales it.

The largest values of the whole record go to the combinations. The program does not know how many records your code asks for: add one earthquake for each.

After running, the log gives the mass, the main period and the base shear. The **Drift** table gives how much each storey leans, with the earthquake already multiplied by q. The table **Earthquake modes** says how much mass each mode moves, and in **Vibration** you can watch them.

An earthquake gives largest values without a sign. That is why each result has two curves, one adding the earthquake and one taking it away, and the checks try the signs. In the combinations, give 1 to the earthquake in one direction and the factor you want to the other, for example 0.3.

Crossed ties are counted in pairs: one goes slack and the other takes all the force. With the design spectrum, the movements come out divided by q. In second order, the earthquake is added as worked out in first order.

## Analysis

Press **Run** or **F5**. If you change something that affects the calculation, the results are put away until you run it again. With **Instant** it is worked out at every change.

- **Shear (Timoshenko):** counts shear deformation. It is on from the start and matters in short, deep bars.
- **Inextensible:** ignores the stretching of bars that bend, as many exercises by hand do.
- **Second order (P-Delta):** writes equilibrium on the structure once it has moved.

### Reviewing the model

**Results > Review the model** looks for the usual drawing mistakes: joints that almost touch, bars drawn twice, bars that cross or pass over a joint without being joined, and loose joints. **See** selects them and **Put right** mends them; you can undo it. It also warns about load cases without loads, a self-weight that is missing or counts twice, and coarse meshes.

When you run, the log tells you if it finds any.

### Second order

Use it when the structure is slender or heavily compressed. **Buckling** gives you a good hint: if the factor is below 10, turn it on.

- **Out of plumb, 1 / …** leans the whole structure in the direction you choose. With 200, a 4 m column leans 2 cm.
- **Bow, 1 / …** curves the compressed bars.
- With 0 there is no imperfection.

The log says how much the moments grow compared with first order. If you read **It buckles under these loads**, the structure cannot carry them: make it stiffer or lower the loads. In second order load cases cannot be added up, so always look at the combinations.

### If it is a mechanism

It lacks supports or has too many hinges. In Properties, with nothing selected, press **See how it moves** and you will see where it gives way.

## Results

**Diagrams.** Axial force, shear, moment, torsion and deflection. In 3D there is shear and moment in both directions of the section. Under the drawing you have the largest and smallest values, and the bar where they are.

**Stress.** σ = N/A ± M·y/I at each point, in colour on the bar. In 3D, blue is tension and red is compression. In 2D you see the largest value, without a sign.

**Influence line.** Choose a reaction, an internal force or a movement, and where. The curve gives its value when a load of 1 kN stands at each point of the road.

**Moving train.** The vehicle runs along the level bars, or along the ones you tick with **Train road**. **Move** starts it and **Worst position** finds the largest value. **Make a load case** keeps that position as ordinary loads. In **Edit** you can type your own axles.

![A train crosses a viaduct](img/en-tren.webp)

**Buckling.** The factor that would have to multiply the loads for the structure to buckle, and the shape it would take. Slabs and walls count too.

**Slabs and walls.** This view paints on each piece the result you choose:

- **Deflection**, and **pressure on the ground** if the slab rests on it. The ground pushes but does not pull: where it reads 0, the slab has lifted.
- **Moments m₁, m₂ and m₁₂**, in kN·m per metre. In a slab, m₁ bends along X and m₂ along Z. In a wall, m₁ is level and m₂ upright. They are positive when they stretch the bottom face.
- **Shears v₁ and v₂**, how much of their strength is **used up** if you typed the data of the check, and the in-plane forces **n₁, n₂ and n₁₂**, in kN per metre. In a wall, n₂ is the load that comes down.
- **For the steel:** the moment that the bars of each face and direction have to resist, twist included. If you type fcd, fyd and the distance to the face in the types, also the cm² per metre, for bending only.

In **In** you choose whether to paint all of them, only slabs, only walls or the selection. Leave the mouse on one to read every value at that point.

> Right where a column touches the slab, the moment keeps growing as the mesh gets finer, because the column joins at a point. Read the value at the face of the column.

**Hanging beams.** Beam and slab work together, as a T, so the beam is also in tension. Its moment and axial force are those of the beam alone: check it with both at once. For a steel beam this means that it is connected to the slab.

**Vibration.** Natural frequencies and their shapes. In **Mass** you choose whether only the bars count, or the loads of a load case too.

**Earthquake in time.**

![A building moving during an earthquake, with the graph of its movement](img/en-tiempo.webp)

It appears if some earthquake has an accelerogram. **Move** plays the earthquake at its real speed and the graph marks the instant. Choose what is drawn: the movement or the acceleration of a joint, or the base shear. **Go to the largest** jumps to the worst moment. The table **Earthquake in time** has the numbers and can be saved as CSV.

**Plastic hinges (pushover).**

![A frame pushed until it falls, with the hinges numbered and the capacity curve](img/en-pushover.webp)

Some loads stay and others grow until the structure falls. You define it in **Define > Plastic hinges (pushover)**:

- **Those that stay:** a load case or a combination, for example the loads that are there during an earthquake.
- **What grows:** the loads of a load case, or a sideways push with the shape of the main mode or in proportion to the mass.
- **Plastic moment:** it comes from the materials of each section and drops with the axial force. You can also type it, as in plastic analysis exercises.
- **Compare with:** if there is an earthquake, it finds the movement it would ask for, with the N2 method of EN 1998-1.

The circles are the hinges, with the order in which they open. The redder, the more they have turned. **Move** repeats the process from the start and **Go to the largest** jumps to the largest load. The table **Plastic hinges** says where each one opens and at what load.

A hinge can open at any point of a bar, not only at its ends. The program does not check whether the section can turn that much: look at the final turn in the table.

**Tables.** Press a row to select its bar or joint. **Copy** takes it to a spreadsheet and **CSV** saves it.

## Concrete and steel

![Concrete section window](img/en-hormigon.webp)

**Making a section.** In **Concrete > New section**, choose plain, reinforced or prestressed, and the shape. Enter the materials with their factors, and the rows of bars. The drawing changes as you type, and you can drag the rows of bars and the edges. Press OK and the section is in the list, ready to be given to the bars.

**Reading the results.** In **Forces** you choose a bar that is already solved, or type your own.

| Tab | What it gives |
| --- | --- |
| Strength | N–M diagram, use, steel needed and shear |
| Service | Whether it is cracked, and the stresses. Use forces without load factors |
| Moment–curvature | Cracking, yield and failure |
| Slender column | Slenderness, its limit and the first-order moment it admits |
| Properties | Area, inertias, steel ratio and weight |

**Use** is what is asked divided by what it resists. Above 1, it fails.

**Checking the whole structure.** Press **Check** and each bar is coloured by its use. With the envelope, every combination is checked. **Table** gives the detail.

**Slender columns.** If a bar passes the slenderness limit, the program tells you. You have two ways: work in second order, or use the **Slender column** tab with its buckling length. Do not use both at once, because you would count the effect twice.

**Prestress.** Enter the stress of the tendons **after losses**: the program does not work them out. When you press OK, the load case **Prestress (P)** is made, and you add it to your combinations with the factor you want. The path is set in the properties of each bar: how far the tendons rise at the ends and in the middle. The diagrams show only the prestress forces that come from the restraints; the check also counts the rest.

### Beam steel

![Steel needed along the beams of a concrete frame](img/en-armado.webp)

The view **Steel needed** draws, along each beam, the cm² that are needed at the bottom and at the top. The table **Beam steel** sums it up by zones, with a proposal of bars, the links and the least amounts of the code. With a single load case or combination it also gives the cracked sag and the crack width of the section you have: choose a service combination and set the creep in the section.

### Steel

In **Define > Steel check** you write γM0, γM1 and the yield strength of each section. **Fill in with** puts in the nominal value of steels S235 to S460. The **Design check** view then colours each bar, and the **Steel** table gives the detail:

- **Strength:** axial force, both moments and shear together, at every point, by the class of the section.
- **Buckling:** about both axes and lateral-torsional, with the interaction of method 2 in annex B.
- **Buckling lengths:** the length of the bar times a factor β, which you change in its properties. If a column is drawn in several stretches, raise it so that it covers the whole height.
- **C₁:** it is 1, which is on the safe side. With a moment that changes a lot along the bar you can raise it.

Above 1, the bar fails the check.

**Choosing the profiles.** In the same window, **Choose the lightest** changes each section for the lightest profile that passes. You can also limit the sag of the bars and the drift of the storeys, and let it look in every series.

### Connections

![An end plate drawn to scale, with what each row of bolts resists](img/en-uniones.webp)

In **Define > Steel connections** there are two types: the **end plate**, which joins a beam to the flange of a column, and the **base plate** at the foot of a column. Add one, put it **On every beam of this section** or **At the foot of every column**, and run.

- **Find the lightest** tries bolts, thicknesses and rows until it finds the one that uses the least steel among those that pass.
- The window says how much each row of bolts resists and what limits it.
- The **Connections** table gives the moment and the shear each end resists, its initial stiffness and whether it is rigid, semi-rigid or pinned.

### Shear and punching of slabs

![The punching perimeters of each column, in colour](img/en-punzonamiento.webp)

It checks the columns that hold a slab without beams or walls. In **Define > Shear and punching** you type γc, the concrete, the distance from the bars to the face and the steel there is next to the column in each direction. You also choose how to count the moments: those of the analysis or the fixed values of the code.

The **Design check** view paints the perimeter of each column on its slab, without the edges and openings. The **Punching** table has the detail:

- **Passes:** the slab holds on its own.
- **Needs links:** those given in Asw/sr, spread up to the outer perimeter in the table.
- **Too thin:** not even with links. Make the slab thicker or the column larger.

In a slab on the ground, it takes off the pressure of the soil under the perimeter and also looks at perimeters closer to the column.

With the same data it checks the **shear** without links all over the slab. You see it in the **Slabs and walls** view, under **Shear used up**, and in the **Shear in slabs** table. It leaves out what is closer than one effective depth to a support. At the end of a wall shear gathers: use a finer mesh there.

### Foundations

- **Footings:** in **Define > Footings** you type the pressure the ground can take, the friction and the materials. Each support has its type of footing, which you can also choose in the properties of the joint.
- **Find the size** looks for the smallest square footing that passes with the chosen result. **Find one size for each support** does it for all.
- **Foundation beams and piles:** in the properties of the bar, under **On the ground**, type the subgrade modulus and the width. The ground pushes but does not pull, so the beam may lift. If the bar is upright it works as a pile with ground at its sides.

The **Design check** view colours each footing, and the **Footings** table gives the pressure, sliding, shear, punching and the steel in each direction. The **Ground** table gives the pressure and the settlement of the beams on the ground.

![A building with its footings, coloured by how much they are used](img/en-zapatas.webp)

## Solution and report

**Solution** writes out the calculation by hand with the force method and virtual work: the released structure, a diagram for each unknown, δ coefficients, equations and internal forces. You can choose which restraints are released and see that the result stays the same. It is first order, for one load case or combination, not for the envelope.

**Calculation report** (**Ctrl + P**) brings together data, sections, loads, combinations, reactions, diagrams, tables and the concrete check. Press **Print** and choose “Save as PDF” if you want a file.

![Calculation report](img/en-memoria.webp)

## Saving and sharing

- **Save** (**Ctrl + S**) downloads a `.tsuriai.json` file. **Open** (**Ctrl + O**) brings it back.
- The last model stays in your browser and is there when you return. Do not rely on that alone: if you clear the browser's data, it is lost.
- **Copy link** gives an address that holds the whole model. Whoever opens it sees the same. If the model is very large, use **Save**.

### Working with other programs

- **File > Export to OpenSees (Python)** writes a Python program that solves the same structure with OpenSees and says how far it is from Tsuriai. To use it: `pip install openseespy` and run the file. It is also a way to go on there with what is missing here.
- **File > Export IFC (BIM)** saves the structure as IFC4: beams, columns, slabs, walls and footings, each with its section, its material and its storey. Revit, ArchiCAD, Tekla and IFC viewers open it.
- **File > Import IFC (BIM)** reads the beams, columns, slabs and walls of an IFC2x3 or IFC4 file. As in a BIM model the beams end at the face of the column, it takes them to its axis.

After importing, look at the supports, the hinges and the sections, and add the loads: an IFC does not bring them. What cannot be read is counted in the window before you accept.

The **Quantities** table adds up the pieces, metres, volume, weight and surface of each section.

## Units and signs

Everything is in metres, kN and °C; sections, in centimetres; profiles and reinforcing bars, in millimetres.

- **Axial force:** positive in tension.
- **Moment:** always drawn on the tension side. In 2D it is positive when the bottom face is in tension.
- **Shear:** the derivative of the moment along the bar.
- **Axes:** X to the right, Y up and Z towards you.
- Bars are named by their joints: **AB** goes from A to B, and its x is measured from A.

## Keys

| Key | What it does |
| --- | --- |
| F1 | Open or close this manual |
| F5 | Run |
| Ctrl + K | Find a command |
| Ctrl + P | Calculation report |
| B | Draw bars |
| Esc | Back to selecting |
| F | Fit the model in the window |
| Delete | Delete the selection |
| Ctrl + Z, Ctrl + Y | Undo and redo |
| Ctrl + A | Select all |
| Ctrl + S, Ctrl + O | Save and open |

## If something goes wrong

| What happens | What to do |
| --- | --- |
| “No results” | Press **F5**. Changing the model puts the results away |
| “No supports” or “Mechanism” | It lacks supports or has too many hinges. Try **See how it moves** |
| Two crossing bars do not work together | There is no joint at the crossing. Add it with **Results > Review the model** |
| You cannot put a moment on a joint | It is a hinge. Put the moment at the end of a bar |
| “The work plane is seen edge-on” | Turn the view or choose another plane |
| The train says there is no road | Tick **Train road** on the bars it runs along |
| The weight is not counted | Type 1 in **Self-weight** in a load case |
| 3D shows lines only | Press the last button next to the cube |

A number that looks wrong? Open an [issue on GitHub](https://github.com/Tsubakikamado/tsuriai/issues) and paste the link to your model.

## What it does not do

- There are no cables, curved bars or bars of varying section. A rigid floor ties the joints across, but it has no weight and does not bend.
- With slabs or walls there is no train or solution by hand. Buckling and second order do count them. Punching is checked only at columns, not at the ends of walls.
- In 3D structures of more than 40 joints, the modes of vibration take the weights to the joints and to the middle of each bar.
- For earthquakes there is no vertical part. With an accelerogram the structure is still elastic: no plastic hinges or dampers (for yielding there is the pushover), and each earthquake moves the ground in one direction only.
- With bars on the ground there is no buckling, train, pushover or solution by hand. In earthquakes, their forces are given only at the ends of each bar: divide it if it is long. The settlement of footings is not worked out.
- The pushover does not work with slabs or walls, and pushes in one direction at a time.
- Outside the pushover, the material is elastic and rotations are small. There is no lateral-torsional buckling, and no warping in torsion.
- It applies no code for you. Concrete and steel are checked with the laws of EN 1992-1-1:2004 and EN 1993-1-1:2005, and with your factors. Timber and aluminium are not checked.
- In concrete it does not check torsion or sideways shear, and it does not work out prestress losses.
- In steel it does not check torsion, shear buckling of the web or concentrated loads. Connections are only end plates to the flange of a column and base plates, and their stiffness does not change the analysis.
