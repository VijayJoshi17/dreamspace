import { create } from 'zustand';
import type { Point, Side } from '../model/types';
import type { Units } from '../model/units';

export type Selection =
  | { kind: 'wall'; id: string; side?: Side }
  | { kind: 'point' | 'room' | 'opening' | 'item'; id: string };

export type Tool = { type: 'select' } | { type: 'wall' } | { type: 'room' };

export type View = 'plan' | 'split' | '3d';

interface EditorStore {
  view: View;
  /** Hides the outside walls between the camera and the rooms. */
  cutaway: boolean;
  units: Units;
  tool: Tool;
  selection: Selection | null;
  /** First corner of the wall or room being drawn. */
  draft: Point | null;

  setView: (view: View) => void;
  setCutaway: (cutaway: boolean) => void;
  setUnits: (units: Units) => void;
  setTool: (tool: Tool) => void;
  select: (selection: Selection | null) => void;
  setDraft: (draft: Point | null) => void;
}

export const useEditor = create<EditorStore>()((set) => ({
  view: 'split',
  cutaway: true,
  units: 'metric',
  tool: { type: 'select' },
  selection: null,
  draft: null,

  setView: (view) => set({ view }),
  setCutaway: (cutaway) => set({ cutaway }),
  setUnits: (units) => set({ units }),
  setTool: (tool) => set({ tool, draft: null, selection: null }),
  select: (selection) => set({ selection }),
  setDraft: (draft) => set({ draft }),
}));
