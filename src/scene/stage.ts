import type { RootState } from '@react-three/fiber';
import { useEditor } from '../store/editor';

const stage: { current: RootState | null } = { current: null };

/** Called by the 3D view when it appears and disappears. */
export const setStage = (state: RootState | null) => {
  stage.current = state;
};

const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

/** The 3D view, opened if it was not, once it shows the current design. */
export async function readyStage(): Promise<RootState> {
  const { view, setView, select } = useEditor.getState();
  if (view === 'plan') setView('split');
  // Marks around the selection do not belong in pictures.
  select(null);
  for (let i = 0; i < 100 && !stage.current; i++) await wait(100);
  if (!stage.current) throw new Error('The 3D view could not be opened.');
  await settle();
  return stage.current;
}

/** Waits until changes have been drawn. */
export async function settle() {
  await wait(250);
  await new Promise((resolve) => requestAnimationFrame(resolve));
}
