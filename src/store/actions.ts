import { framePhoto, holdsPhoto } from '../catalog/photo';
import { readPicture } from './picture';
import { areaKind, createArea, makeGarden } from '../catalog/garden';
import { itemType } from '../catalog/furniture';
import { createItem, duplicateItems, placeItem, shiftItems, turnItems } from '../catalog/placing';
import {
  addOpening,
  edit,
  patch,
  remove,
  removePoint,
  removeWall,
  setNote,
} from '../model/operations';
import { wholeWalls } from '../model/curve';
import { contains, labelPoint } from '../model/geometry';
import { leastPoints, setArea } from '../model/garden';
import { GRID } from '../model/snap';
import { floorArea, roomShapes } from '../model/topology';
import type { Design, Item, Note, Point } from '../model/types';
import { useDesign } from './design';
import { selectedItems, useEditor, type Selection } from './editor';
import { leaveHome, useWalk } from './walk';

const TABLE = {
  wall: 'walls',
  point: 'points',
  room: 'rooms',
  opening: 'openings',
  item: 'items',
  note: 'notes',
  area: 'areas',
} as const;

/** Whether the selected thing still exists, for example after an undo. */
export const isSelectable = (design: Design, s: Selection) =>
  s.kind === 'items' ? s.ids.every((id) => id in design.items) : s.id in design[TABLE[s.kind]];

export function deleteSelection() {
  const { selection, select } = useEditor.getState();
  if (!selection || selection.kind === 'room') return;
  if (selection.kind === 'items') {
    useDesign.getState().apply((d) => selection.ids.reduce((r, id) => remove(r, 'items', id), d));
    return select(null);
  }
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

/** An empty frame asks for a picture, which the catalogue would cover on a phone. */
function askForPhoto(type: string) {
  if (holdsPhoto(itemType(type)) && window.matchMedia('(max-width: 760px)').matches) {
    useEditor.getState().setPanel(null);
  }
}

/** Adds the furniture being previewed; `keep` carries on with another one. */
export function placeGhostItem(keep: boolean) {
  const { ghostItem, startPlacing, setTool, select } = useEditor.getState();
  if (!ghostItem) return;
  useDesign.getState().apply(addItem(ghostItem));
  if (keep) return startPlacing(ghostItem.type);
  setTool({ type: 'select' });
  select({ kind: 'item', id: ghostItem.id });
  askForPhoto(ghostItem.type);
}

/** Adds furniture without pointing at a place: in the selected room, or the largest. */
export function addInRoom(type: string) {
  const { selection } = useEditor.getState();
  const { design, apply } = useDesign.getState();
  const kind = itemType(type);
  if (!kind) return;
  const beside = design.items[selectedItems(selection)[0] ?? ''];
  const rooms = roomShapes(design);
  const room =
    rooms.find((r) => selection?.kind === 'room' && r.room.id === selection.id) ??
    rooms.find((r) => beside && contains(r.outer, beside)) ??
    [...rooms].sort((a, b) => floorArea(design, b.face) - floorArea(design, a.face))[0];
  const at = room ? labelPoint(room.outer, room.holes) : { x: 0, y: 0 };
  const item = placeItem(design, createItem(kind), at, 0);
  apply(addItem(item));
  useEditor.getState().setTool({ type: 'select' });
  useEditor.getState().select({ kind: 'item', id: item.id });
  askForPhoto(type);
}

/** Selects the next or previous room, opening or piece of furniture on this floor. */
export function selectNext(step: 1 | -1) {
  const { design } = useDesign.getState();
  const { selection, setTool, select } = useEditor.getState();
  const all = (['room', 'item', 'opening', 'wall', 'note', 'area'] as const).flatMap((kind) =>
    (kind === 'wall'
      ? wholeWalls(design).map(({ walls }) => walls[0]!.id)
      : Object.keys(design[TABLE[kind]])
    ).map((id) => ({ kind, id })),
  );
  if (all.length === 0) return;
  const current = selection?.kind === 'items' ? selection.ids[0] : selection?.id;
  const index = all.findIndex((s) => s.id === current);
  const next = index < 0 ? (step > 0 ? 0 : all.length - 1) : index + step;
  setTool({ type: 'select' });
  select(all[(next + all.length) % all.length]!);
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
  const ids = selectedItems(selection);
  const turned = (item: Item) => ({ ...item, rotation: item.rotation + angle });
  if (tool.type === 'item') {
    useEditor.setState({ tool: { type: 'item', item: turned(tool.item) } });
    if (ghostItem) setGhostItem(turned(ghostItem));
  } else if (ids.length > 0) {
    useDesign.getState().apply((d) => turnItems(d, ids, angle));
  }
}

export function nudgeItem(delta: Point) {
  const ids = selectedItems(useEditor.getState().selection);
  if (ids.length === 0) return false;
  useDesign.getState().apply((d) => shiftItems(d, ids, delta));
  return true;
}

export function duplicateSelection() {
  const { selection, selectItems } = useEditor.getState();
  const { design, apply } = useDesign.getState();
  const originals = selectedItems(selection).flatMap((id) => design.items[id] ?? []);
  if (originals.length === 0) return;
  const copies = duplicateItems(originals);
  apply((d) => copies.reduce((result, copy) => addItem(copy)(result), d));
  selectItems(copies.map((c) => c.id));
}

/** Adds a piece of furniture to the selection, or takes it out again. */
export function toggleItem(id: string) {
  const { selection, selectItems } = useEditor.getState();
  const ids = selectedItems(selection);
  selectItems(ids.includes(id) ? ids.filter((i) => i !== id) : [...ids, id]);
}

/** Selects an item that is being picked up, unless its whole group is. */
export function grabItem(id: string) {
  const { selection, select } = useEditor.getState();
  if (!(selection?.kind === 'items' && selection.ids.includes(id))) select({ kind: 'item', id });
}

/** Moves an item, or the group it is selected with, as part of a drag. */
export function dragItem(base: Design, id: string, delta: Point, tolerance: number): Design {
  const ids = selectedItems(useEditor.getState().selection);
  if (ids.length < 2 || !ids.includes(id)) return moveItem(base, id, delta, tolerance);
  const onGrid = (v: number) => Math.round(v / GRID) * GRID;
  return shiftItems(base, ids, { x: onGrid(delta.x), y: onGrid(delta.y) });
}

/** Starts drawing a part of the garden, on the floor and in the view where that works. */
export function startArea(kind: string) {
  const { home, design, goToFloor } = useDesign.getState();
  if (design !== home.floors[0]) goToFloor(home.floors[0]!.id);
  const { view, setView, setTool } = useEditor.getState();
  leaveHome();
  if (view === '3d') {
    setView(globalThis.matchMedia?.('(max-width: 760px)').matches ? 'plan' : 'split');
  }
  setTool({ type: 'area', kind });
}

/** Adds the area that was drawn and selects it, if there are enough corners. */
export function finishArea(points = useEditor.getState().corners) {
  const { tool, setTool, select } = useEditor.getState();
  if (tool.type !== 'area') return;
  const kind = areaKind(tool.kind);
  if (points.length < leastPoints(kind)) return;
  const area = createArea(kind, points);
  useDesign.getState().apply((d) => setArea(d, area));
  setTool({ type: 'select' });
  select({ kind: 'area', id: area.id });
}

/** Lays out a whole garden around the lowest floor. */
export function addGarden() {
  const { home, goToFloor, apply } = useDesign.getState();
  goToFloor(home.floors[0]!.id);
  apply(makeGarden);
  useEditor.getState().fitPlan();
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

/** Enough for a print that is seen from close by, while many still fit in a home. */
const PHOTO_PIXELS = 1024;

/** Puts a picture of the user in a frame, which takes on its proportions. */
export async function addPhoto(id: string, file: Blob) {
  const { src, aspect } = await readPicture(file, PHOTO_PIXELS);
  useDesign.getState().apply((d) => framePhoto(d, id, src, aspect));
}

/** Puts a picture behind the plan of the current floor. */
export async function addTrace(file: Blob) {
  const { src, aspect } = await readPicture(file, TRACE_PIXELS);
  // A first guess; most plans show a home about this wide.
  const width = 12;
  const height = width / aspect;
  useDesign
    .getState()
    .apply((d) => ({ ...d, trace: { src, x: 0, y: 0, width, height, opacity: 0.6 } }));
  useEditor.getState().setTool({ type: 'trace', mode: 'scale' });
}

/** Steps back one level: the walk, the drag, the line being drawn, the tool, the selection. */
export function escape() {
  const design = useDesign.getState();
  const editor = useEditor.getState();
  if (useWalk.getState().walker) leaveHome();
  else if (design.base) design.cancel();
  else if (editor.draft) editor.setDraft(null);
  else if (editor.tool.type !== 'select') editor.setTool({ type: 'select' });
  else if (editor.selection) editor.select(null);
  else editor.setPanel(null);
}
