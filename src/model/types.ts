import { z } from 'zod';

const metres = z.number().min(-10_000).max(10_000);
const size = z.number().min(0.01).max(1_000);
const id = z.string().min(1).max(64);

/** A material from the library, optionally recoloured. */
export const finishSchema = z.object({
  material: z.string().max(64),
  color: z
    .string()
    .regex(/^#[0-9a-f]{6}$/i)
    .optional(),
});

export const pointSchema = z.object({ x: metres, y: metres });

export const wallSchema = z.object({
  id,
  a: id,
  b: id,
  height: size,
  thickness: size,
  left: finishSchema,
  right: finishSchema,
  /** Shared by the straight pieces that together make a curved wall. */
  curve: id.optional(),
});

export const openingSchema = z.object({
  id,
  wall: id,
  kind: z.enum(['door', 'window', 'opening']),
  style: z.string().max(64),
  /** Distance from the wall's point `a` to the centre of the opening. */
  at: metres,
  width: size,
  height: size,
  /** Height of the bottom edge above the floor. */
  sill: z.number().min(0).max(1_000),
  /** Which end of the opening the hinges are on. */
  hinge: z.enum(['start', 'end']),
  /** Which side of the wall a door opens towards. */
  swing: z.enum(['left', 'right']),
  frame: finishSchema,
});

export const roomSchema = z.object({
  id,
  name: z.string().max(80),
  /** Point ids in order, with the room on the left when walking along them. */
  points: z.array(id).min(3),
  floor: finishSchema,
  ceiling: finishSchema,
});

/** What a piece of furniture is in reality, as found in a shop or at home. */
export const productSchema = z.object({
  name: z.string().max(120).optional(),
  /** Anyone can share a home, so nothing but web pages. */
  link: z
    .string()
    .max(2000)
    .regex(/^https?:\/\/[^\s]+$/i)
    .optional(),
  price: z.number().min(0).max(1e9).optional(),
  /** Already there, so it costs nothing. */
  owned: z.boolean().optional(),
});

/** A picture of the user, kept in the home itself. */
const pictureSchema = z
  .string()
  .max(12_000_000)
  .regex(/^data:image\/(png|jpeg|webp);base64,[A-Za-z0-9+/=]+$/);

export const itemSchema = z.object({
  id,
  type: z.string().max(64),
  x: metres,
  y: metres,
  /** Clockwise on the plan. At zero the item's back faces up the plan. */
  rotation: z.number().min(-1_000).max(1_000),
  elevation: z.number().min(0).max(1_000),
  width: size,
  depth: size,
  height: size,
  finishes: z.record(z.string().max(64), finishSchema),
  product: productSchema.optional(),
  /** What is in a picture frame. */
  photo: pictureSchema.optional(),
});

export const noteSchema = z.discriminatedUnion('kind', [
  z.object({ id, kind: z.literal('dimension'), a: pointSchema, b: pointSchema }),
  z.object({
    id,
    kind: z.literal('label'),
    x: metres,
    y: metres,
    text: z.string().max(200),
    /** Height of the letters in metres. */
    size: z.number().min(0.05).max(5),
  }),
]);

/** A piece of the ground outside: a lawn, a terrace, a path. */
export const areaSchema = z.object({
  id,
  name: z.string().max(80),
  /** Its corners, or the line that a path follows. */
  points: z.array(pointSchema).min(2).max(200),
  /** Only for a path. */
  width: z.number().min(0.2).max(20).optional(),
  /** Runs through its corners as a soft line. */
  curved: z.boolean().optional(),
  finish: finishSchema,
  /** What stands around it. */
  edge: z
    .object({
      type: z.enum(['fence', 'hedge', 'wall']),
      height: z.number().min(0.2).max(4),
      finish: finishSchema.optional(),
    })
    .optional(),
  /** Full of flowers. */
  planted: z.boolean().optional(),
});

/** A picture of an existing plan to draw over, from its top left corner. */
export const traceSchema = z.object({
  src: pictureSchema,
  x: metres,
  y: metres,
  width: size,
  height: size,
  opacity: z.number().min(0).max(1),
});

/** A roof that comes down into a floor, so that its ceilings slope. */
export const slopeSchema = z.object({
  type: z.enum(['gable', 'hip', 'shed']),
  /** Steepness in degrees. */
  pitch: z.number().min(5).max(70),
  /** Quarter turns. */
  turn: z.number().int().min(0).max(3).optional(),
  /** Height of the ceiling at the walls where the roof begins. */
  knee: z.number().min(0.1).max(5),
});

export const designSchema = z.object({
  id,
  name: z.string().max(120),
  points: z.record(id, pointSchema),
  walls: z.record(id, wallSchema),
  openings: z.record(id, openingSchema),
  rooms: z.record(id, roomSchema),
  items: z.record(id, itemSchema),
  /** Dimensions and texts on the plan. */
  notes: z.record(id, noteSchema).default({}),
  /** Only for the lowest floor. Later ones lie on top. */
  areas: z.record(id, areaSchema).default({}),
  trace: traceSchema.optional(),
  /** Only for the floor right under the roof. */
  slope: slopeSchema.optional(),
});

export const roofSchema = z.object({
  type: z.enum(['none', 'flat', 'gable', 'hip', 'shed']),
  /** Steepness in degrees. */
  pitch: z.number().min(5).max(70),
  /** Quarter turns, for the ridge of a gable and the low side of a single slope. */
  turn: z.number().int().min(0).max(3).optional(),
  /** How far it reaches past the walls. */
  overhang: z.number().min(0).max(2),
  finish: finishSchema,
});

export const costsSchema = z.object({
  currency: z.string().regex(/^[A-Z]{3}$/),
  /** By what they are for: one piece, or a square metre. */
  prices: z.record(z.string().max(200), z.number().min(0).max(1e9)),
  budget: z.number().min(0).max(1e12).optional(),
});

/** Where a home stands, for the sun. */
export const siteSchema = z.object({
  /** Degrees clockwise from the top of the plan. */
  north: z.number().min(0).max(360),
  /** Degrees, negative in the south. */
  latitude: z.number().min(-66).max(66),
  place: z.string().max(60).optional(),
});

export const homeSchema = z.object({
  version: z.literal(1),
  id,
  name: z.string().max(120),
  /** From the bottom up. */
  floors: z.array(designSchema).min(1).max(20),
  roof: roofSchema.optional(),
  costs: costsSchema.optional(),
  site: siteSchema.optional(),
  /** Shared by homes that are versions of each other: the id of the first one. */
  family: id.optional(),
});

export type Finish = z.infer<typeof finishSchema>;
export type Point = z.infer<typeof pointSchema>;
export type Wall = z.infer<typeof wallSchema>;
export type Opening = z.infer<typeof openingSchema>;
export type Note = z.infer<typeof noteSchema>;
export type Area = z.infer<typeof areaSchema>;
export type Trace = z.infer<typeof traceSchema>;
export type Room = z.infer<typeof roomSchema>;
export type Product = z.infer<typeof productSchema>;
export type Item = z.infer<typeof itemSchema>;
/** One floor of a home: what the editor works on at a time. */
export type Design = z.infer<typeof designSchema>;
export type Roof = z.infer<typeof roofSchema>;
export type Slope = z.infer<typeof slopeSchema>;
export type Costs = z.infer<typeof costsSchema>;
export type Site = z.infer<typeof siteSchema>;
export type Home = z.infer<typeof homeSchema>;
export type Side = 'left' | 'right';
