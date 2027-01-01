import { addOpening, remove, removePoint, removeWall } from '../model/operations';
import type { Design } from '../model/types';
import { useDesign } from './design';
import { useEditor, type Selection } from './editor';

const TABLE = {
  wall: 'walls',
  point: 'points',
  room: 'rooms',
  opening: 'openings',
  item: 'items',
} as const;

/** Whether the selected thing still exists, for example after an undo. */
export const isSelectable = (design: Design, s: Selection) => s.id in design[TABLE[s.kind]];

export function deleteSelection() {
  const { selection, select } = useEditor.getState();
  if (!selection || selection.kind === 'room') return;
  const { kind, id } = selection;
  useDesign.getState().apply((d) => {
    if (kind === 'wall') return removeWall(d, id);
    if (kind === 'point') return removePoint(d, id);
    return remove(d, kind === 'item' ? 'items' : 'openings', id);
  });
  select(null);
}

/** Adds the door or window being previewed and selects it. */
export function placeGhost() {
  const { ghost, setTool, select } = useEditor.getState();
  if (!ghost) return;
  useDesign.getState().apply((d) => addOpening(d, ghost));
  setTool({ type: 'select' });
  select({ kind: 'opening', id: ghost.id });
}

/** Steps back one level: the drag, the line being drawn, the tool, the selection. */
export function escape() {
  const design = useDesign.getState();
  const editor = useEditor.getState();
  if (design.base) design.cancel();
  else if (editor.draft) editor.setDraft(null);
  else if (editor.tool.type !== 'select') editor.setTool({ type: 'select' });
  else if (editor.selection) editor.select(null);
  else editor.setPanel(null);
}
