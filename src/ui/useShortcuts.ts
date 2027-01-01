import { useEffect } from 'react';
import { deleteSelection, escape } from '../store/actions';
import { useDesign } from '../store/design';
import { useEditor } from '../store/editor';

const isTyping = (target: EventTarget | null) =>
  target instanceof HTMLElement && target.closest('input, textarea, select, dialog') !== null;

export function useShortcuts() {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (isTyping(e.target)) return;
      const { undo, redo } = useDesign.getState();
      const { setTool, setView } = useEditor.getState();
      const key = e.key.toLowerCase();
      if (e.ctrlKey || e.metaKey) {
        if (key === 'z') (e.shiftKey ? redo : undo)();
        else if (key === 'y') redo();
        else return;
      } else if (e.altKey) return;
      else if (key === 'v') setTool({ type: 'select' });
      else if (key === 'w') setTool({ type: 'wall' });
      else if (key === 'r') setTool({ type: 'room' });
      else if (key === '1') setView('plan');
      else if (key === '2') setView('split');
      else if (key === '3') setView('3d');
      else if (key === 'escape') escape();
      else if (key === 'delete' || key === 'backspace') deleteSelection();
      else return;
      e.preventDefault();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);
}
