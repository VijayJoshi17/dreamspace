import { create } from 'zustand';
import { emptyDesign } from '../model/operations';
import type { Design } from '../model/types';

const HISTORY_LIMIT = 200;

interface DesignStore {
  design: Design;
  past: Design[];
  future: Design[];
  /** The design as it was when the current drag started. */
  base: Design | null;

  load: (design: Design) => void;
  /** Applies a change as one undoable step. */
  apply: (change: (design: Design) => Design) => void;
  /**
   * Shows a change as part of a drag. It is always computed from the design as
   * it was when the drag started, so passing over a wall leaves no trace.
   */
  preview: (change: (base: Design) => Design) => void;
  commit: () => void;
  cancel: () => void;
  undo: () => void;
  redo: () => void;
}

export const useDesign = create<DesignStore>()((set, get) => ({
  design: emptyDesign(),
  past: [],
  future: [],
  base: null,

  load: (design) => set({ design, past: [], future: [], base: null }),

  apply: (change) => {
    get().commit();
    const { design, past } = get();
    const next = change(design);
    if (next === design) return;
    set({ design: next, past: [...past, design].slice(-HISTORY_LIMIT), future: [] });
  },

  preview: (change) =>
    set((s) => {
      const base = s.base ?? s.design;
      return { base, design: change(base) };
    }),

  commit: () =>
    set((s) => {
      if (!s.base) return s;
      if (s.base === s.design) return { base: null };
      return { base: null, past: [...s.past, s.base].slice(-HISTORY_LIMIT), future: [] };
    }),

  cancel: () => set((s) => (s.base ? { design: s.base, base: null } : s)),

  undo: () => {
    if (get().base) return get().cancel();
    set((s) => {
      const previous = s.past.at(-1);
      if (!previous) return s;
      return { design: previous, past: s.past.slice(0, -1), future: [s.design, ...s.future] };
    });
  },

  redo: () =>
    set((s) => {
      const [next, ...future] = s.future;
      if (!next || s.base) return s;
      return { design: next, past: [...s.past, s.design], future };
    }),
}));
