# Research and architecture

## What exists

| Project                                                            | Stack                              | What we take from it                                                                                                  |
| ------------------------------------------------------------------ | ---------------------------------- | --------------------------------------------------------------------------------------------------------------------- |
| [Pascal Editor](https://github.com/pascalorg/editor)               | React Three Fiber, Zustand, WebGPU | Validates the stack. Needs a WebGPU browser; we stay on WebGL 2 so it runs everywhere.                                |
| [blueprint3d](https://github.com/palm/blueprint3d) (several forks) | Plain three.js                     | Walls joined at shared corners, with rooms derived from them.                                                         |
| [openPlan3D](https://github.com/laanlabs/openPlan3D)               | SvelteKit, three.js                | Precise 2D plan next to a live 3D view.                                                                               |
| Planner 5D, Homestyler, Coohom, Sweet Home 3D                      | Commercial / desktop               | Users draw in 2D and judge in 3D. Accurate measurement and snapping are the usual complaints about the simpler tools. |

Forking was considered and rejected: the closest fit (Pascal) is a large
monorepo tied to WebGPU and Next.js, and the part that matters, the wall and
room model, is small enough to own and test properly.

## Principles

1. **One model, many views.** The design is a plain JSON document. The 2D plan
   and the 3D scene are both pure functions of it; neither owns state.
2. **No backend.** Everything runs in the browser and is stored there. Designs
   move between machines as files.
3. **No binary assets.** Furniture is parametric and textures are generated, so
   everything can be resized and recoloured, and there is no asset licensing.

## Decisions

### Rendering: three.js through React Three Fiber (WebGL 2)

The editor is mostly UI and state, which React handles well, and the scene maps
naturally to components. The canvas renders on demand, so an idle editor costs
no GPU time. The 2D plan is SVG: crisp at any zoom, easy to hit-test and easy to
test.

### Walls: a graph with shared points

Walls reference two point ids. Moving a corner moves every wall attached to it,
and the walls form a planar graph as long as crossings are split on insertion.

### Rooms: faces of the wall graph

Each wall becomes two directed half-edges. At every point, outgoing edges are
sorted by angle, and always taking the next one traces the enclosed faces.
Counter-clockwise faces are rooms; clockwise ones are outer boundaries, which
become holes when they sit inside another room. After an edit, new faces are
matched to previous rooms by shared points, so names and finishes survive.

### Openings: cut while building the wall, not with CSG

Doors and windows are axis-aligned rectangles on a flat wall. Splitting the wall
face into a grid around them is exact and instant, keeps texture coordinates in
metres, and avoids the robustness problems of boolean mesh operations.

### Furniture: parametric parts

A catalogue entry is a function from size to a list of primitive parts, each
with a material slot. The same list draws the 3D model, the thumbnail and the
plan symbol, so they cannot disagree. glTF models can be added later as another
kind of entry.

### Layout check: measured, not guessed

`src/catalog/check.ts` is a pure function from a floor to a list of findings. It
grows a strip in front of things until it meets something, sweeps door leaves,
compares furniture part by part so that chairs may stand under tables, and
floods a grid of the floor to see which rooms can be reached. The templates and
one-click furnishing have to pass it in the tests.

### Kitchens: every arrangement is tried

`catalog/kitchen.ts` takes the longest free stretch of each wall, then tries all
places for the fridge, the sink and the hob and scores them: worktop beside each,
the walk between them, the sink at a window and the hob away from it. The gaps are
filled with the fewest cabinets that fit exactly. The result is ordinary furniture,
so everything else in the app works with it. Its tests run the layout check on
every plan.

### Electrics: ordinary items with a symbol

Sockets, switches and downlights are catalogue items on a wall or ceiling, so
placing, undo, saving and the shopping list work as for furniture. On the plan
they are drawn as symbols, larger than they are. `catalog/electrical.ts` knows what
each kind of room and piece of furniture needs, reports what is missing and adds it.
Its amounts are common recommendations, not the rules of any country, and its notes
stay out of the layout check. Running it twice adds nothing.

### Sunlight: one sun for the plan and the 3D view

`model/sun.ts` knows where the sun is for a place, month and time, and both the 3D
light and the plan ask it. For the hours in each room it looks from spots on every
pane towards the sun every ten minutes, and tests the walls and the roof of the
home in between. Times are by the sun, because clock time would need time zones.

### Curved walls: straight pieces that act as one

A curve is stored as straight walls on one arc that share a `curve` id, so rooms,
areas, furnishing and the layout check need to know nothing about it.
`model/curve.ts` reads the shape back from the pieces (a _run_) and divides it
again when it bends or its ends move. Doors and windows are flat, so each gets a
piece that is wide enough. Anything that shows or changes walls one by one uses
`wholeWalls` or `runOf`, and a run is known by the id of its first piece.

### Sloped ceilings: the roof decides

A floor can carry the shape of the roof that comes down into it (`Design.slope`).
`model/roof.ts` turns that into planes, and `model/attic.ts` answers how high the
ceiling is at any place. Walls, ceilings, gables, furnishing, the layout check and
the walk all ask it, so they cannot disagree. Ceilings and walls are cut along the
lines where planes meet. A roof window is an item that lies in the slope, and its
opening is cut out of both the ceiling and the covering.

A dormer is an item too, but its roof is one more part of the roof of the home
(`model/dormer.ts`). Where it stands, `atticOf` answers with the ceiling of the
dormer, so everything above follows it, and `Attic.main` is the roof without
dormers. How far a dormer goes back and how high it stands follow from the slope:
`hangUp` sets both when it is placed, and again when the roof or the walls change.

Only the top floor slopes:
adding a floor above makes it level again.

### Building work: geometry, not identity

`catalog/renovation.ts` compares where walls are, not which ones they are. Splitting a
wall gives its parts new ids, but nobody has to build anything for that. A stretch of
wall is new when no wall of the other version lies on it (within 5 cm), and the same
the other way round for what comes down. Openings match by place and size.

### Own pictures: inside the item

A photo is a data URL on the item (`Item.photo`), at most 1024 pixels along a side, so
it follows the home through undo, copies, files and the online save without a store of
its own. Only shared links leave it out. Any item type with a slot called `photo` can
hold one. `scene/Photo.tsx` lays it over that part and crops it instead of stretching it.

### CAD: the oldest format, written by hand

`plan/dxf.ts` writes DXF R12. Every CAD program reads it, and unlike later versions it
needs no tables of handles and objects. Walls become lines along their surfaces that
stop at openings and where walls meet, door swings stay arcs, and each kind of
furniture is a block. Symbols come from the same components as the plan:
`svgShapes` calls them as functions, so they must not use hooks.

### The garden: flat areas in order

Areas on the lowest floor (`Design.areas`) are corners, or a line with a width for a
path. Their order is what lies on top of what, and the home is on top of them all. In
3D they are all at one height: the ground writes no depth and is drawn in order before
everything else, so nothing flickers. Fences, hedges and flowers are not stored.
`catalog/garden.ts` derives them as ordinary furniture, which gives them a place in the
plan, in 3D and in the way of people walking.

### Versions: homes of their own

A version is a complete home that remembers which one it came from. That keeps
saving, syncing, sharing and undo as they are, and any two homes can be compared.

### State: Zustand with snapshot history

Documents are immutable, so undo is a list of references. Dragging updates the
document live but records a single history step.

### Saving: in the browser first, on a server later

The site is static, and homes are kept in IndexedDB. Only `src/store/storage.ts`
knows that: it lists, saves and deletes whole homes, and refuses to overwrite a
newer copy.

### Accounts: the browser stays in charge, Supabase keeps a copy

Everything works without an account and without a connection. For those who sign
in, `src/store/sync.ts` compares the homes here with those online and sends or
fetches what differs. Each home online has a revision, and a write only succeeds
if it names the latest one. A home changed in two places is kept twice. Deleting
leaves an empty row behind, so an account that looks empty by mistake never
deletes anything here.

People sign in with a link by email, which only works in the browser that asked
for it. Who may see what is decided in the database, by `supabase/schema.sql`.
[ONLINE.md](ONLINE.md) has the setup. Without it there is no sign-in button.

## Conventions

- Lengths are metres, angles are radians.
- Plan `(x, y)` maps to world `(x, 0, y)`. Plan y points down the screen.
- A wall's **left** side is the side of its `(dy, -dx)` normal, where
  `(dx, dy)` runs from point `a` to point `b`.

## Look and feel

The interface stays quiet so that the home is what stands out. These rules come
from [Unslop](https://github.com/heydamir/unslop) by Damir Sokolovsky (CC BY 4.0):

- Space comes in steps of 4 px, and controls are 32 px high, or 44 px for fingers.
- Text is 12, 13, 14, 16 or 20 px, in weights 400, 500 and 600.
- Corners are 8 px on controls, 12 px on cards and 16 px on floating panels.
- The accent colour marks what is selected and where the focus is, nothing else.
- Amber marks what the layout check found, and nothing else.
- Icons are 16 px with a 1.5 px line, and 20 px in the tool rail.
- Hovering fades in 150 ms. Layout never animates.

## Layout

```
src/model     document types, geometry, rooms, operations (no React, no three)
src/store     design and editor state
src/catalog   furniture definitions and materials; `parts.ts` has the shapes,
              `builders.ts` what several pieces share, `items/` one file per category
src/plan      2D editor (SVG)
src/scene     3D view
src/ui        panels, toolbar, inspector
supabase      the database for homes saved online
e2e           browser tests of the main journeys
```

## Not there yet

Curved walls, photorealistic rendering and real-time collaboration.
The document carries a version number so these can be added with a migration.
