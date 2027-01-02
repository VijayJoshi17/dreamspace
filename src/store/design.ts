import { create } from 'zustand';
import { settleRoof } from '../catalog/placing';
import { emptyHome } from '../model/home';
import type { Design, Home } from '../model/types';

const HISTORY_LIMIT = 200;

interface Snapshot {
  home: Home;
  /** The floor being edited. */
  design: Design;
}

interface DesignStore extends Snapshot {
  past: Snapshot[];
  future: Snapshot[];
  /** How things were when the current drag started. */
  base: Snapshot | null;

  load: (home: Home) => void;
  /** Applies a change to the current floor as one undoable step. */
  apply: (change: (design: Design) => Design) => void;
  /** Applies a change to the whole home, optionally moving to another floor. */
  applyHome: (change: (home: Home) => Home, floor?: (home: Home) => Design) => void;
  /**
   * Shows a change as part of a drag. It is always computed from the design as
   * it was when the drag started, so passing over a wall leaves no trace.
   */
  preview: (change: (base: Design) => Design) => void;
  /** The same for the home as a whole. */
  previewHome: (change: (base: Home) => Home) => void;
  commit: () => void;
  cancel: () => void;
  undo: () => void;
  redo: () => void;
  /** Moves to another floor. This is not a change, so it cannot be undone. */
  goToFloor: (id: string) => void;
}

const initial = (home: Home): Snapshot => ({ home, design: home.floors[0]! });

function withFloor({ home, design }: Snapshot, changed: Design): Snapshot {
  const next = settleRoof(design, changed);
  if (next === design) return { home, design };
  return {
    home: { ...home, floors: home.floors.map((f) => (f.id === design.id ? next : f)) },
    design: next,
  };
}

const snapshot = ({ home, design }: Snapshot): Snapshot => ({ home, design });

export const useDesign = create<DesignStore>()((set, get) => {
  const step = (next: Snapshot) => {
    const { home, past } = get();
    if (next.home === home) return;
    set({ ...next, past: [...past, snapshot(get())].slice(-HISTORY_LIMIT), future: [] });
  };

  return {
    ...initial(emptyHome()),
    past: [],
    future: [],
    base: null,

    load: (home) => set({ ...initial(home), past: [], future: [], base: null }),

    apply: (change) => {
      get().commit();
      step(withFloor(get(), change(get().design)));
    },

    applyHome: (change, floor) => {
      get().commit();
      const home = change(get().home);
      const current = home.floors.find((f) => f.id === get().design.id);
      step({ home, design: floor?.(home) ?? current ?? home.floors[0]! });
    },

    preview: (change) =>
      set((s) => {
        const base = s.base ?? snapshot(s);
        return { base, ...withFloor(base, change(base.design)) };
      }),

    previewHome: (change) =>
      set((s) => {
        const base = s.base ?? snapshot(s);
        const home = change(base.home);
        return { base, home, design: home.floors.find((f) => f.id === base.design.id)! };
      }),

    commit: () =>
      set((s) => {
        if (!s.base) return s;
        if (s.base.home === s.home) return { base: null };
        return { base: null, past: [...s.past, s.base].slice(-HISTORY_LIMIT), future: [] };
      }),

    cancel: () => set((s) => (s.base ? { ...s.base, base: null } : s)),

    undo: () => {
      if (get().base) return get().cancel();
      set((s) => {
        const previous = s.past.at(-1);
        if (!previous) return s;
        return { ...previous, past: s.past.slice(0, -1), future: [snapshot(s), ...s.future] };
      });
    },

    redo: () =>
      set((s) => {
        const [next, ...future] = s.future;
        if (!next || s.base) return s;
        return { ...next, past: [...s.past, snapshot(s)], future };
      }),

    goToFloor: (id) => {
      get().commit();
      const design = get().home.floors.find((f) => f.id === id);
      if (design) set({ design });
    },
  };
});
