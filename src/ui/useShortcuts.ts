import { useEffect } from 'react';
import { GRID } from '../model/snap';
import {
  deleteSelection,
  duplicateSelection,
  escape,
  nudgeItem,
  selectNext,
  turnItem,
} from '../store/actions';
import { useDesign } from '../store/design';
import { useEditor } from '../store/editor';
import { leaveHome, stepInside } from '../store/walk';

const ARROWS: Record<string, { x: number; y: number }> = {
  arrowleft: { x: -GRID, y: 0 },
  arrowright: { x: GRID, y: 0 },
  arrowup: { x: 0, y: -GRID },
  arrowdown: { x: 0, y: GRID },
};

const isTyping = (target: EventTarget | null) =>
  target instanceof HTMLElement && target.closest('input, textarea, select, dialog') !== null;

export function useShortcuts() {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (isTyping(e.target)) return;
      const { undo, redo } = useDesign.getState();
      const { panel, setDialog, setPanel, setTool, setView } = useEditor.getState();
      const key = e.key.toLowerCase();
      if (e.ctrlKey || e.metaKey) {
        if (key === 'z') (e.shiftKey ? redo : undo)();
        else if (key === 'y') redo();
        else if (key === 'd') duplicateSelection();
        else return;
      } else if (e.altKey) return;
      else if (key === 'v') setTool({ type: 'select' });
      else if (key === 'w') setTool({ type: 'wall' });
      else if (key === 'r') setTool({ type: 'room' });
      else if (key === 'm') setTool({ type: 'measure' });
      else if (key === 't') setTool({ type: 'label' });
      else if (key === '1') setView('plan');
      else if (key === '2') setView('split');
      else if (key === '3') {
        leaveHome();
        setView('3d');
      } else if (key === '4') {
        if (Object.keys(useDesign.getState().design.walls).length > 0) stepInside();
      } else if (key === 'n') selectNext(e.shiftKey ? -1 : 1);
      else if (key === '?') setDialog('keys');
      else if (key === 'f') setPanel(panel === 'furniture' ? null : 'furniture');
      else if (key === 'q' || key === 'e') {
        const step = e.shiftKey ? Math.PI / 2 : Math.PI / 12;
        turnItem(key === 'q' ? -step : step);
      } else if (key in ARROWS) {
        if (!nudgeItem(ARROWS[key]!)) return;
      } else if (key === 'escape') escape();
      else if (key === 'delete' || key === 'backspace') deleteSelection();
      else return;
      e.preventDefault();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);
}
