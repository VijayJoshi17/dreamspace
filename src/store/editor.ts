import type { Category } from '../catalog/furniture';
import { create } from 'zustand';
import { createItem } from '../catalog/placing';
import { itemType } from '../catalog/furniture';
import type { Item, Opening, Point, Side } from '../model/types';
import type { Units } from '../model/units';

export type Selection =
  | { kind: 'wall'; id: string; side?: Side }
  | { kind: 'point' | 'room' | 'opening' | 'item' | 'note' | 'area'; id: string }
  | { kind: 'items'; ids: string[] };

/** The furniture that is selected, alone or together. */
export const selectedItems = (s: Selection | null): string[] =>
  s?.kind === 'item' ? [s.id] : s?.kind === 'items' ? s.ids : [];

export type Tool =
  | { type: 'select' }
  | { type: 'wall' }
  | { type: 'room' }
  | { type: 'measure' }
  | { type: 'label' }
  | { type: 'trace'; mode: 'move' | 'scale' }
  | { type: 'opening'; style: string }
  | { type: 'item'; item: Item }
  | { type: 'area'; kind: string };

/** The catalogue shown beside the tools. */
export type PanelName =
  'doors' | 'windows' | 'furniture' | 'trace' | 'check' | 'kitchen' | 'power' | 'sun' | 'garden';

export type View = 'plan' | 'split' | '3d';

const UNITS = 'dreamspace.units';

function savedUnits(): Units {
  try {
    return localStorage.getItem(UNITS) === 'imperial' ? 'imperial' : 'metric';
  } catch {
    return 'metric';
  }
}

interface EditorStore {
  view: View;
  /** Hides the outside walls between the camera and the rooms. */
  cutaway: boolean;
  /** Shows the whole home from outside, with its roof. */
  exterior: boolean;
  /** Time of day in the 3D view, in hours. */
  hour: number;
  /** Month of the year for the sun, from 0. */
  month: number;
  /** Rooms where someone used the switch. Elsewhere lamps go on when it gets dark. */
  lights: Record<string, boolean>;
  units: Units;
  /** Shows the length of every wall on the plan. */
  lengths: boolean;
  tool: Tool;
  selection: Selection | null;
  /** First corner of the wall or room being drawn. */
  draft: Point | null;
  /** The corners so far of the area being drawn. The last one is the draft. */
  corners: Point[];
  /** The line marked on the picture to set its scale. */
  line: [Point, Point] | null;
  panel: PanelName | null;
  /** What the layout check is pointing at. */
  issue: string | null;
  /** The part of the catalogue that is open, or null for the overview. */
  category: Category | null;
  /** A window that is open over the app. */
  dialog: 'list' | 'export' | 'keys' | 'compare' | null;
  /** The door or window that a click would place, shown in both views. */
  ghost: Opening | null;
  /** The furniture that a click would place. */
  ghostItem: Item | null;

  /** Counts requests to show everything on the plan. */
  fits: number;

  setView: (view: View) => void;
  fitPlan: () => void;
  setCutaway: (cutaway: boolean) => void;
  setExterior: (exterior: boolean) => void;
  setHour: (hour: number) => void;
  setMonth: (month: number) => void;
  setLight: (room: string, on: boolean) => void;
  setLengths: (lengths: boolean) => void;
  setUnits: (units: Units) => void;
  setTool: (tool: Tool) => void;
  select: (selection: Selection | null) => void;
  /** Selects pieces of furniture, whether there are none, one or more. */
  selectItems: (ids: string[]) => void;
  setDraft: (draft: Point | null) => void;
  setCorners: (corners: Point[]) => void;
  setLine: (line: [Point, Point] | null) => void;
  setDialog: (dialog: EditorStore['dialog']) => void;
  setPanel: (panel: PanelName | null) => void;
  setIssue: (issue: string | null) => void;
  setCategory: (category: Category | null) => void;
  setGhost: (ghost: Opening | null) => void;
  setGhostItem: (item: Item | null) => void;
  startPlacing: (type: string) => void;
}

export const useEditor = create<EditorStore>()((set, get) => ({
  // Two views side by side need more room than a phone has.
  view: globalThis.matchMedia?.('(max-width: 760px)').matches ? 'plan' : 'split',
  cutaway: true,
  exterior: false,
  hour: 14,
  month: 3,
  lights: {},
  units: savedUnits(),
  lengths: false,
  tool: { type: 'select' },
  selection: null,
  draft: null,
  corners: [],
  line: null,
  panel: null,
  issue: null,
  category: null,
  dialog: null,
  ghost: null,
  ghostItem: null,

  fits: 0,

  setView: (view) => set({ view }),
  fitPlan: () => set({ fits: get().fits + 1 }),
  setCutaway: (cutaway) => set({ cutaway }),
  setExterior: (exterior) => set({ exterior, selection: null }),
  // Another time of day is a fresh start for all lamps.
  setHour: (hour) => set({ hour, lights: {} }),
  setMonth: (month) => set({ month, lights: {} }),
  setLight: (room, on) => set({ lights: { ...get().lights, [room]: on } }),
  setLengths: (lengths) => set({ lengths }),
  setUnits: (units) => {
    try {
      localStorage.setItem(UNITS, units);
    } catch {
      // The choice then only lasts until the page is closed.
    }
    set({ units });
  },
  setTool: (tool) =>
    set({
      tool,
      draft: null,
      corners: [],
      line: null,
      ghost: null,
      ghostItem: null,
      selection: null,
    }),
  select: (selection) => set({ selection, issue: null }),
  selectItems: (ids) =>
    set({
      issue: null,
      selection:
        ids.length > 1 ? { kind: 'items', ids } : ids[0] ? { kind: 'item', id: ids[0] } : null,
    }),
  setDraft: (draft) => set({ draft, corners: [] }),
  setCorners: (corners) => set({ corners, draft: corners.at(-1) ?? null }),
  setLine: (line) => set({ line, draft: null }),
  setDialog: (dialog) => set({ dialog }),
  setIssue: (issue) => set({ issue }),
  setCategory: (category) => set({ category }),
  setPanel: (panel) =>
    set({
      panel,
      tool: { type: 'select' },
      draft: null,
      corners: [],
      line: null,
      ghost: null,
      ghostItem: null,
    }),
  setGhost: (ghost) => set({ ghost }),
  setGhostItem: (ghostItem) => set({ ghostItem }),
  startPlacing: (id) => {
    const type = itemType(id);
    if (type) get().setTool({ type: 'item', item: createItem(type) });
  },
}));
