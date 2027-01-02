import { MousePointer2 } from 'lucide-react';
import { useEffect, useState } from 'react';

/** Looks around by moving the mouse alone, as in a game. */
export function MouseLook() {
  const [locked, setLocked] = useState(false);
  useEffect(() => {
    const change = () => setLocked(document.pointerLockElement !== null);
    document.addEventListener('pointerlockchange', change);
    return () => document.removeEventListener('pointerlockchange', change);
  }, []);
  if (locked) return <span className="crosshair" />;
  if (!globalThis.matchMedia?.('(pointer: fine)').matches) return null;
  return (
    <button
      type="button"
      title="Look around by moving the mouse. Esc gives it back."
      onClick={(e) => {
        const canvas = e.currentTarget.closest('.scene')?.querySelector('canvas');
        // It is refused for a moment after Esc; another click then works.
        void Promise.resolve(canvas?.requestPointerLock()).catch(() => {});
        e.currentTarget.blur();
      }}
    >
      <MousePointer2 size={16} />
      Mouse look
    </button>
  );
}
