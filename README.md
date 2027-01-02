# Dreamspace

An interactive 3D home design platform to visualise, customise, and personalise your dream spaces with furniture, colours, texture, and architectural elements.

It runs entirely in the browser. No account is needed: your homes stay on your own computer, unless you sign in to have them on all your devices.

![A floor plan next to the same home in 3D](docs/images/split.webp)

| Walk through it                                                | See it from outside                                         |
| -------------------------------------------------------------- | ----------------------------------------------------------- |
| ![Inside the living room at eye height](docs/images/walk.webp) | ![The whole house with a tiled roof](docs/images/roof.webp) |

## What you can do

**Build**

- Draw rooms and walls in 2D, with snapping and exact lengths in metres or feet
- Place doors and windows, and add floors and stairs
- Choose a flat, gable or hip roof
- Trace over a picture of an existing floor plan, set to its real scale
- Measure, add text, and show the length of every wall

**Furnish and decorate**

- Choose from more than 260 pieces in 15 categories, from sofas, beds and kitchens to plants, pictures, curtains, pianos and garden furniture
- Place furniture that settles against walls and on top of other things, then resize, turn and recolour it
- Change the material and colour of every wall, floor and ceiling
- Furnish a room with one click, and apply one of five styles to a room or the whole home
- Give a piece the name, size, price and shop link of a real product, or mark it as something you already have
- Move whole rooms with everything in them, or several things together

**Check that it works**

- Find doors that hit furniture, rooms that are cut off, and beds, kitchens and bathrooms without enough room around them
- See every finding on the plan, updated while you move things

**Plan a kitchen**

- Pick a shape, and cabinets in common widths fill the walls of the room, around its doors and windows
- The sink, hob and fridge get places with worktop beside them, in easy reach of each other
- Choose fronts and a worktop, and get a list of every cabinet with its width

**Curve a wall**

- Drag the handle of a wall to bend it, up to half a circle, or type how deep it goes
- Doors and windows fit into the curve, and the room, its area and the roof follow

**Plan an attic**

- Let the roof come down into the top floor, from one, two or all sides, at any pitch
- Ceilings, walls and gables follow it, and roof windows let the sun in
- Put dormers in the slope, pointed or wide, for headroom and a window
- See how much of the floor is at least 2 m high, and what does not fit under the slope

**Hang your own pictures**

- Put your photos and art in frames, posters, canvases and table frames, which take on their proportions
- See them up close in 3D and on a walk. They stay in the home itself and never go into a shared link

**Plan the building work**

- Compare two versions of a home and see what has to come down (yellow) and what is new (red)
- Get a list for the builder: metres and square metres of wall, openings to cut or close, doors and windows to fit
- Print it to scale

**Lay out the garden**

- Draw lawns, terraces, decks, paths, drives, flower beds and ponds, with straight or soft edges
- Put a fence, hedge or wall around them, which opens by itself where a path goes through
- Get a whole garden in one click: a lawn with a hedge, a terrace at the garden door and a path to the front door
- See it from inside through the windows, walk out into it, and get the square metres and metres of fence in the list

**Follow the sun**

- Set north, a city and the month, and see when direct sun comes into every room
- Watch where it falls on the floor through the day, on the plan and in 3D
- Walls, balconies, the roof and the floors above keep the sun out as they would

**Plan the electrics**

- Sockets, switches, lights and smoke detectors where beds, desks, screens, worktops and appliances need them, with one click or by hand
- See what every room lacks and how bright it will be, and print an electrical plan
- Inside the home, the light switches work

**Show it to others**

- A presentation with pictures of every furnished room, plans to scale, finishes and the shopping list, to print or save as a PDF

**Try versions**

- Change things in a copy of your home, then see both side by side with their costs, open floor and layout problems

**Look around**

- Edit in the plan and in 3D at the same time
- Step inside and walk through the home at eye height, with doors that open
- Tap the floor to go there, or anything to see it up close and change it on the spot
- Change the time of day, and see the lamps come on in the evening

**Take it with you**

- 4K pictures and 360° panoramas
- Plans printed to scale, or as PNG or SVG
- A CAD drawing (DXF) for architects and builders, with walls, doors, furniture and more on layers
- 3D models in glTF
- A shopping list with quantities, litres of paint, shop links and your own prices, measured against your budget, also as CSV
- Design files, and links that contain a whole home

Everything saves as you go, and every change can be undone. Press `?` in the app for the keyboard shortcuts.

Homes are kept in your browser. With [a Supabase project](docs/ONLINE.md), people can also
sign in by email and find their homes on every device.

## Develop

You need Node.js 22 or newer.

```sh
npm install
npm run dev      # start the app
npm run check    # types, lint, unit tests and build
npm run e2e      # browser tests; first run: npx playwright install chromium
```

Every change to `main` that passes its checks is published to GitHub Pages, once that is
switched on under Settings, Pages, with “GitHub Actions” as the source.

`npm run build` writes a static site to `dist`, which any web server can host from any folder.

- [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) explains how the code fits together
- [docs/MARKET.md](docs/MARKET.md) compares Dreamspace with other home design tools
- [CLAUDE.md](CLAUDE.md) holds the working agreements
