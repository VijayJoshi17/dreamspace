import { duplicateItem, placeItem } from '../catalog/placing';
import {
  addOpening,
  edit,
  patch,
  remove,
  removePoint,
  removeWall,
  setNote,
} from '../model/operations';
import type { Design, Item, Note, Point } from '../model/types';
import { useDesign } from './design';
import { useEditor, type Selection } from './editor';

const TABLE = {
  wall: 'walls',
  point: 'points',
  room: 'rooms',
  opening: 'openings',
  item: 'items',
  note: 'notes',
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
    return remove(d, TABLE[kind], id);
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

const addItem = (item: Item) => (design: Design) =>
  edit(design, (draft) => {
    draft.items[item.id] = item;
  });

export function previewItem(p: Point, tolerance: number) {
  const { tool, setGhostItem } = useEditor.getState();
  if (tool.type !== 'item') return;
  setGhostItem(placeItem(useDesign.getState().design, tool.item, p, tolerance));
}

/** Adds the furniture being previewed; `keep` carries on with another one. */
export function placeGhostItem(keep: boolean) {
  const { ghostItem, startPlacing, setTool, select } = useEditor.getState();
  if (!ghostItem) return;
  useDesign.getState().apply(addItem(ghostItem));
  if (keep) return startPlacing(ghostItem.type);
  setTool({ type: 'select' });
  select({ kind: 'item', id: ghostItem.id });
}

/** Moves an item as part of a drag, letting it settle against its surroundings. */
export function moveItem(base: Design, id: string, delta: Point, tolerance: number): Design {
  const item = base.items[id];
  if (!item) return base;
  const { x, y, rotation, elevation } = placeItem(
    base,
    item,
    { x: item.x + delta.x, y: item.y + delta.y },
    tolerance,
  );
  return patch(base, 'items', id, { x, y, rotation, elevation });
}

/** Turns the selected item, or the one about to be placed. */
export function turnItem(angle: number) {
  const { tool, selection, ghostItem, setGhostItem } = useEditor.getState();
  const turned = (item: Item) => ({ ...item, rotation: item.rotation + angle });
  if (tool.type === 'item') {
    useEditor.setState({ tool: { type: 'item', item: turned(tool.item) } });
    if (ghostItem) setGhostItem(turned(ghostItem));
  } else if (selection?.kind === 'item') {
    const item = useDesign.getState().design.items[selection.id];
    if (!item) return;
    useDesign.getState().apply((d) => patch(d, 'items', item.id, turned(item)));
  }
}

export function nudgeItem(delta: Point) {
  const { selection } = useEditor.getState();
  const item = selection?.kind === 'item' && useDesign.getState().design.items[selection.id];
  if (!item) return false;
  const moved = { x: item.x + delta.x, y: item.y + delta.y };
  useDesign.getState().apply((d) => patch(d, 'items', item.id, moved));
  return true;
}

export function duplicateSelection() {
  const { selection, select } = useEditor.getState();
  const item = selection?.kind === 'item' && useDesign.getState().design.items[selection.id];
  if (!item) return;
  const copy = duplicateItem(item);
  useDesign.getState().apply(addItem(copy));
  select({ kind: 'item', id: copy.id });
}

/** Adds a dimension or a text and selects it. */
export function addNote(note: Note) {
  useDesign.getState().apply((d) => setNote(d, note));
  const { setTool, select } = useEditor.getState();
  setTool({ type: 'select' });
  select({ kind: 'note', id: note.id });
}

/** The most pixels a traced picture keeps along either side. */
const TRACE_PIXELS = 2200;

/** Puts a picture behind the plan of the current floor. */
export async function addTrace(file: Blob) {
  const image = await createImageBitmap(file);
  const k = Math.min(1, TRACE_PIXELS / Math.max(image.width, image.height));
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(image.width * k);
  canvas.height = Math.round(image.height * k);
  const context = canvas.getContext('2d')!;
  // Transparent drawings are usually meant to be on white.
  context.fillStyle = '#fff';
  context.fillRect(0, 0, canvas.width, canvas.height);
  context.drawImage(image, 0, 0, canvas.width, canvas.height);
  image.close();
  const src = canvas.toDataURL('image/jpeg', 0.85);
  // A first guess; most plans show a home about this wide.
  const width = 12;
  const height = (width * canvas.height) / canvas.width;
  useDesign
    .getState()
    .apply((d) => ({ ...d, trace: { src, x: 0, y: 0, width, height, opacity: 0.6 } }));
  useEditor.getState().setTool({ type: 'trace', mode: 'scale' });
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
