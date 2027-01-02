import { Maximize, Minus, Plus, RulerDimensionLine } from 'lucide-react';
import { useEffect, useRef, useState, type PointerEvent } from 'react';
import { isElectrical } from '../catalog/electrical';
import { footprint } from '../catalog/placing';
import { finishColor, lighten } from '../catalog/materials';
import { areaKind } from '../catalog/garden';
import { openingAt, openingPreset, wallNear } from '../catalog/openings';
import { joints, mostBend, runOf, wholeWalls, type Run } from '../model/curve';
import {
  add,
  distance,
  dot,
  labelPoint,
  leftOf,
  lerp,
  rotate,
  scale,
  sub,
  unit,
} from '../model/geometry';
import {
  addRectangle,
  addWalls,
  bendWall,
  movePoints,
  moveNote,
  moveWall,
  newId,
  patch,
  updateOpening,
} from '../model/operations';
import {
  addCorner,
  areaOutline,
  areaSizes,
  gardenCorners,
  moveArea,
  moveCorner,
} from '../model/garden';
import { moveRoom, snapRoomShift } from '../model/moveRoom';
import { GRID, snapPoint, snapWallShift, type Snap } from '../model/snap';
import { floorArea, roomShapes, topology, wallPolygon } from '../model/topology';
import { moveTrace } from '../model/trace';
import type { Area, Design, Item, Point } from '../model/types';
import { formatArea, formatLength, parseLength } from '../model/units';
import {
  addNote,
  dragItem,
  finishArea,
  grabItem,
  toggleItem,
  placeGhost,
  placeGhostItem,
  previewItem,
} from '../store/actions';
import { useDesign } from '../store/design';
import { selectedItems, useEditor, type Selection } from '../store/editor';
import { Dimension, ends } from './Dimension';
import { PlanGarden } from './PlanGarden';
import { PlanIssues } from './PlanIssues';
import { PlanItem } from './PlanItem';
import { PlanLow } from './PlanLow';
import { PlanNote } from './PlanNote';
import { PlanOpening } from './PlanOpening';
import { PlanCircuits } from './PlanSymbol';
import { PlanSun } from './PlanSun';
import { PlanWalker } from './PlanWalker';
import { useViewport } from './useViewport';

/** How near the pointer has to be to snap, in pixels. */
const SNAP_PIXELS = 12;
/** Movement below this is a click, not a drag. */
const DRAG_PIXELS = 4;

/** What is drawn on top of what. Symbols have to stay visible. */
const layer = (i: Item) => (isElectrical(i) ? 1000 : 0) + i.elevation + i.height;

const path = (points: Point[]) => `M${points.map((p) => `${p.x} ${p.y}`).join('L')}Z`;

/** Something on the plan that can be picked up. */
type Target = Extract<Selection, { id: string }>;

type Gesture =
  | { type: 'pan'; select: boolean }
  | { type: 'drag'; target: Target; from: Point }
  | { type: 'turn'; id: string }
  | { type: 'bend'; id: string; from: Point }
  | { type: 'corner'; id: string; index: number; from: Point; added: boolean }
  | { type: 'draw' }
  | { type: 'frame'; from: Point }
  | { type: 'trace'; from: Point };

interface ActiveGesture {
  gesture: Gesture;
  pointer: number;
  x: number;
  y: number;
  moved: boolean;
}

export function PlanView() {
  const svg = useRef<SVGSVGElement>(null);
  const { size, viewport, toPlan, toScreen, zoomAt, zoomBy, panBy, fit } = useViewport(svg);
  const design = useDesign((s) => s.design);
  const homeId = useDesign((s) => s.home.id);
  const below = useDesign((s) => s.home.floors[s.home.floors.indexOf(s.design) - 1]);
  const {
    tool,
    selection,
    draft,
    corners,
    units,
    lengths,
    setLengths,
    line,
    ghost,
    ghostItem,
    select,
    selectItems,
    setDraft,
    setCorners,
    setGhost,
    setGhostItem,
  } = useEditor();
  const wiring = useEditor((s) => s.panel === 'power');
  const sunny = useEditor((s) => s.panel === 'sun');
  const [cursor, setCursor] = useState<Snap | null>(null);
  const [typed, setTyped] = useState('');
  const [hovered, setHovered] = useState<string | null>(null);
  /** The pointer has not been let go since the first corner. */
  const [drawingFirst, setDrawingFirst] = useState(false);
  const [frame, setFrame] = useState<[Point, Point] | null>(null);
  const active = useRef<ActiveGesture | null>(null);
  const touches = useRef(new Map<number, Point>());

  const isSelected = (kind: string, id: string) =>
    kind === 'item'
      ? selectedItems(selection).includes(id)
      : selection !== null && selection.kind === kind && 'id' in selection && selection.id === id;
  const drawing = ['wall', 'room', 'measure', 'area'].includes(tool.type);
  const tolerance = SNAP_PIXELS / viewport.scale;

  // Show the whole home when a design is opened.
  const ready = size.width > 0;
  useEffect(() => {
    if (ready) fit(Object.values(useDesign.getState().design.points));
  }, [ready, homeId, fit]);

  const fits = useEditor((s) => s.fits);
  const fitPlan = useEditor((s) => s.fitPlan);
  const fitted = useRef(fits);
  useEffect(() => {
    if (fitted.current === fits) return;
    fitted.current = fits;
    const { points, areas } = useDesign.getState().design;
    fit([...Object.values(points), ...Object.values(areas).flatMap(areaOutline)]);
  }, [fits, fit]);

  useEffect(() => setTyped(''), [draft, tool]);
  useEffect(() => setCursor(null), [tool]);

  const snapTo = (p: Point) => {
    if (tool.type === 'area') {
      const points = Object.fromEntries([...gardenCorners(design), ...corners].entries());
      // The first stroke may become a rectangle, so it goes in any direction.
      const from = corners.length > 1 || areaKind(tool.kind).width !== undefined ? draft : null;
      return snapPoint({ points, walls: {} }, p, { tolerance, from });
    }
    if (tool.type !== 'measure') {
      return snapPoint(design, p, { tolerance, from: tool.type === 'wall' ? draft : null });
    }
    // Measures run between surfaces, not between the middles of walls.
    const surfaces = [
      ...Object.values(topology(design).outlines).flatMap((o) => Object.values(o) as Point[]),
      ...Object.values(design.items).flatMap(footprint),
    ];
    const points = Object.fromEntries(surfaces.entries());
    return snapPoint({ points, walls: {} }, p, { tolerance, from: draft });
  };

  const findGhost = (p: Point) => {
    previewItem(p, tolerance);
    if (tool.type !== 'opening') return;
    setGhost(openingAt(design, openingPreset(tool.style), p, 24 / viewport.scale));
  };

  /** Adds a corner to what is being drawn. */
  const place = (snap: Snap) => {
    const { apply } = useDesign.getState();
    if (tool.type === 'area') {
      const near = (q?: Point) => q !== undefined && distance(q, snap.point) < 0.05;
      if (near(corners[0]) || near(corners.at(-1))) return finishArea();
      return setCorners([...corners, snap.point]);
    }
    if (!draft) return setDraft(snap.point);
    if (tool.type === 'measure') {
      if (distance(draft, snap.point) < 0.01) return;
      return addNote({ id: newId(), kind: 'dimension', a: draft, b: snap.point });
    }
    if (tool.type === 'room') {
      const width = Math.abs(snap.point.x - draft.x);
      const height = Math.abs(snap.point.y - draft.y);
      if (Math.min(width, height) < 0.3) return;
      apply((d) => addRectangle(d, draft, snap.point));
      return setDraft(null);
    }
    if (distance(draft, snap.point) < 0.05) return setDraft(null);
    apply((d) => addWalls(d, [draft, snap.point]));
    // Reaching an existing wall finishes the run; otherwise keep going.
    setDraft(snap.target ? null : snap.point);
  };

  // Typing while drawing a wall sets its exact length.
  useEffect(() => {
    if (tool.type !== 'wall' || !draft || !cursor) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      if (/^[\d.,'"]$/.test(e.key)) setTyped((t) => t + e.key);
      else if (e.key === 'Backspace' && typed) setTyped((t) => t.slice(0, -1));
      else if (e.key === 'Enter') {
        const length = parseLength(typed, units);
        if (length && length >= 0.05) {
          const d = unit(sub(cursor.point, draft));
          if (d.x !== 0 || d.y !== 0) {
            place({ point: add(draft, scale(d, length)), guides: [] });
          }
        } else if (!typed) setDraft(null);
      } else return;
      e.preventDefault();
      e.stopPropagation();
    };
    window.addEventListener('keydown', onKey, true);
    return () => window.removeEventListener('keydown', onKey, true);
  });

  useEffect(() => {
    if (tool.type !== 'area') return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Enter') return;
      e.preventDefault();
      finishArea();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [tool]);

  const onPointerDown = (e: PointerEvent<SVGSVGElement>) => {
    (document.activeElement as HTMLElement | null)?.blur();
    if (e.pointerType === 'touch') {
      touches.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
      if (touches.current.size > 1) {
        // A second finger turns whatever was happening into a pinch.
        useDesign.getState().cancel();
        active.current = null;
        return;
      }
    }
    if (active.current) return;
    e.currentTarget.setPointerCapture(e.pointerId);

    const from = toPlan(e.clientX, e.clientY);
    let gesture: Gesture;
    if (e.button === 1) gesture = { type: 'pan', select: false };
    else if (e.button !== 0) return;
    else if (drawing) {
      gesture = { type: 'draw' };
      const snap = snapTo(from);
      setCursor(snap);
      setDrawingFirst(corners.length === 0);
      place(snap);
    } else if (tool.type === 'label') {
      return addNote({ id: newId(), kind: 'label', ...from, text: 'Text', size: 0.25 });
    } else if (tool.type === 'trace') {
      if (tool.mode === 'move') gesture = { type: 'trace', from };
      else {
        // The end of a line is marked exactly where the pointer is.
        const { setLine } = useEditor.getState();
        if (draft && distance(draft, from) > tolerance) setLine([draft, from]);
        else setDraft(from);
        return;
      }
    } else if (tool.type === 'opening' || tool.type === 'item') {
      findGhost(from);
      if (tool.type === 'opening') placeGhost();
      else placeGhostItem(e.shiftKey);
      return;
    } else {
      const touched = touchedElement(e);
      const handle = touched.closest<SVGElement>('[data-turn]');
      const bend = touched.closest<SVGElement>('[data-bend]');
      const hit = touched.closest<SVGElement>('[data-kind]');
      const corner = touched.closest<SVGElement>('[data-corner]');
      const between = touched.closest<SVGElement>('[data-between]');
      const target = hit && ({ kind: hit.dataset.kind, id: hit.dataset.id } as Target);
      if (target?.kind === 'item' && e.shiftKey) return toggleItem(target.id);
      const edited = selection?.kind === 'area' ? selection.id : '';
      if (corner || between) {
        const index = Number(corner?.dataset.corner ?? between!.dataset.between);
        gesture = { type: 'corner', id: edited, index, from, added: !corner };
      } else if (bend) gesture = { type: 'bend', id: bend.dataset.bend!, from };
      else if (handle) gesture = { type: 'turn', id: handle.dataset.turn! };
      else if (e.shiftKey && (!target || target.kind === 'room' || target.kind === 'area'))
        gesture = { type: 'frame', from };
      else
        gesture =
          // Only a room that is already selected moves, as rooms cover most of the plan.
          target &&
          ((target.kind !== 'room' && target.kind !== 'area') || isSelected(target.kind, target.id))
            ? { type: 'drag', target, from }
            : { type: 'pan', select: true };
      if (gesture.type === 'drag' && target?.kind === 'item') grabItem(target.id);
      else if (gesture.type === 'drag') select(target);
    }
    active.current = {
      gesture,
      pointer: e.pointerId,
      x: e.clientX,
      y: e.clientY,
      moved: false,
    };
  };

  const onPointerMove = (e: PointerEvent<SVGSVGElement>) => {
    const previous = touches.current.get(e.pointerId);
    if (previous) {
      const now = { x: e.clientX, y: e.clientY };
      const other = [...touches.current].find(([id]) => id !== e.pointerId)?.[1];
      touches.current.set(e.pointerId, now);
      if (other) {
        zoomAt(other.x, other.y, distance(now, other) / Math.max(1, distance(previous, other)));
        return;
      }
    }

    const p = toPlan(e.clientX, e.clientY);
    const a = active.current;
    findGhost(p);
    if (drawing && a?.gesture.type !== 'pan') setCursor(snapTo(p));
    if (tool.type === 'trace') setCursor({ point: p, guides: [] });
    if (!a || a.pointer !== e.pointerId) return;
    if (!a.moved && Math.hypot(e.clientX - a.x, e.clientY - a.y) < DRAG_PIXELS) return;
    a.moved = true;

    if (a.gesture.type === 'pan') {
      panBy(e.clientX - a.x, e.clientY - a.y);
      a.x = e.clientX;
      a.y = e.clientY;
    } else if (a.gesture.type === 'turn') {
      const { id } = a.gesture;
      useDesign.getState().preview((d) => {
        const item = d.items[id];
        if (!item) return d;
        const step = e.shiftKey ? Math.PI / 180 : Math.PI / 12;
        const angle = Math.atan2(p.y - item.y, p.x - item.x) - Math.PI / 2;
        return patch(d, 'items', id, { rotation: Math.round(angle / step) * step });
      });
    } else if (a.gesture.type === 'bend') {
      const { id, from } = a.gesture;
      useDesign.getState().preview((d) => {
        const run = runOf(d, id);
        if (!run) return d;
        const moved = dot(sub(p, from), leftOf(unit(sub(run.b, run.a))));
        return bendWall(d, id, snapBend(run, run.bend + moved, tolerance));
      });
    } else if (a.gesture.type === 'corner') {
      const { id, index, added } = a.gesture;
      const points = Object.fromEntries(gardenCorners(design, id).entries());
      const to = snapPoint({ points, walls: {} }, p, { tolerance }).point;
      useDesign
        .getState()
        .preview((d) =>
          added ? addCorner(d, id, index, to) : moveCorner(d, id, index, to, tolerance),
        );
    } else if (a.gesture.type === 'frame') {
      setFrame([a.gesture.from, p]);
    } else if (a.gesture.type === 'trace') {
      const delta = sub(p, a.gesture.from);
      useDesign.getState().preview((d) => moveTrace(d, delta));
    } else if (a.gesture.type === 'drag') {
      drag(a.gesture, p);
    }
  };

  const drag = ({ target, from }: Extract<Gesture, { type: 'drag' }>, p: Point) => {
    const { preview } = useDesign.getState();
    const { id } = target;
    if (target.kind === 'point') {
      preview((d) => {
        const snap = snapPoint(d, p, { tolerance, exclude: [id] });
        return movePoints(d, { [id]: snap.point });
      });
    } else if (target.kind === 'wall') {
      preview((d) => moveWall(d, id, snapWallShift(d, id, sub(p, from), tolerance)));
    } else if (target.kind === 'item') {
      preview((d) => dragItem(d, id, sub(p, from), tolerance));
    } else if (target.kind === 'room') {
      preview((d) => moveRoom(d, id, snapRoomShift(d, id, sub(p, from), tolerance)));
    } else if (target.kind === 'area') {
      const onGrid = (v: number) => Math.round(v / GRID) * GRID;
      const delta = sub(p, from);
      preview((d) => moveArea(d, id, { x: onGrid(delta.x), y: onGrid(delta.y) }));
    } else if (target.kind === 'note') {
      preview((d) => moveNote(d, id, sub(p, from)));
    } else if (target.kind === 'opening') {
      preview((d) => {
        const near = wallNear(d, p, Infinity);
        return near ? updateOpening(d, id, { wall: near.wall.id, at: near.at }) : d;
      });
    }
  };

  const onPointerUp = (e: PointerEvent<SVGSVGElement>) => {
    touches.current.delete(e.pointerId);
    const a = active.current;
    if (!a || a.pointer !== e.pointerId) return;
    active.current = null;
    setFrame(null);
    setDrawingFirst(false);
    if (e.type === 'pointercancel') return useDesign.getState().cancel();

    if (a.gesture.type === 'frame' && a.moved) {
      const { from } = a.gesture;
      const to = toPlan(e.clientX, e.clientY);
      const between = (v: number, p: number, q: number) => v > Math.min(p, q) && v < Math.max(p, q);
      const framed = Object.values(design.items).filter(
        (i) => between(i.x, from.x, to.x) && between(i.y, from.y, to.y),
      );
      selectItems([...new Set([...selectedItems(selection), ...framed.map((i) => i.id)])]);
    } else if (a.gesture.type === 'drag' && !a.moved && a.gesture.target.kind === 'item') {
      // A click on one of a group picks just that one.
      select(a.gesture.target);
    }
    if (['drag', 'turn', 'bend', 'corner', 'trace'].includes(a.gesture.type))
      useDesign.getState().commit();
    else if (a.gesture.type === 'draw' && a.moved) {
      // Press, drag and release draws in one go.
      const end = snapTo(toPlan(e.clientX, e.clientY));
      const [from] = useEditor.getState().corners;
      const shape = tool.type === 'area' && areaKind(tool.kind).width === undefined;
      if (shape && from && corners.length === 1) {
        const to = end.point;
        if (Math.min(Math.abs(to.x - from.x), Math.abs(to.y - from.y)) < 0.2) return;
        finishArea([from, { x: to.x, y: from.y }, to, { x: from.x, y: to.y }]);
      } else if (useEditor.getState().draft) place(end);
    } else if (a.gesture.type === 'pan' && a.gesture.select && !a.moved) {
      const hit = document
        .elementFromPoint(e.clientX, e.clientY)
        ?.closest<SVGElement>('[data-kind="room"], [data-kind="area"]');
      select(hit ? ({ kind: hit.dataset.kind, id: hit.dataset.id } as Target) : null);
    }
  };

  const onPointerOver = (e: PointerEvent<SVGSVGElement>) => {
    const hit = (e.target as Element).closest<SVGElement>('[data-kind]');
    setHovered(hit?.dataset.id ?? null);
  };

  const { x, y, scale: zoom } = viewport;
  const transform = `translate(${size.width / 2} ${size.height / 2}) scale(${zoom}) translate(${-x} ${-y})`;
  const rooms = roomShapes(design);
  const { faces, sides } = topology(design);

  const selectedRun =
    selection?.kind === 'wall' && tool.type === 'select' ? runOf(design, selection.id) : undefined;
  const selectedItem =
    selection?.kind === 'item' && tool.type === 'select' ? design.items[selection.id] : undefined;
  const selectedArea =
    selection?.kind === 'area' && tool.type === 'select' ? design.areas[selection.id] : undefined;
  const labelled = wholeWalls(design).filter(
    ({ walls: [w, ...rest] }) =>
      lengths ||
      isSelected('wall', w!.id) ||
      isSelected('point', w!.a) ||
      isSelected('point', (rest.at(-1) ?? w!).b) ||
      rooms.some(
        ({ room, face }) =>
          isSelected('room', room.id) &&
          [sides[w!.id]!.left, sides[w!.id]!.right].includes(faces.indexOf(face)),
      ),
  );

  return (
    <div className="plan">
      <svg
        ref={svg}
        className={`plan-canvas tool-${tool.type}${wiring ? ' wiring' : ''}`}
        role="application"
        aria-label="Floor plan"
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerCancel={onPointerUp}
        onPointerOver={onPointerOver}
        onPointerLeave={() => {
          setGhost(null);
          setGhostItem(null);
        }}
        onDoubleClick={() => setDraft(null)}
      >
        <Grid size={size} viewport={viewport} />
        <g transform={transform}>
          {design.trace && (
            <image
              href={design.trace.src}
              x={design.trace.x}
              y={design.trace.y}
              width={design.trace.width}
              height={design.trace.height}
              opacity={design.trace.opacity}
              preserveAspectRatio="none"
              pointerEvents="none"
            />
          )}
          <PlanGarden
            design={design}
            selected={selection?.kind === 'area' ? selection.id : undefined}
          />
          {rooms.map(({ room, outer, holes }) => (
            <path
              key={room.id}
              fillOpacity={design.trace && design.trace.opacity > 0 ? 0.4 : undefined}
              data-kind="room"
              data-id={room.id}
              className={`plan-room ${isSelected('room', room.id) ? 'selected' : ''}`}
              d={[outer, ...holes].map(path).join('')}
              style={{
                fill: isSelected('room', room.id)
                  ? undefined
                  : lighten(finishColor(room.floor), 0.22),
              }}
              fillRule="evenodd"
            />
          ))}
          <PlanLow design={design} />
          {below && (
            <g className="plan-below">
              {Object.values(below.walls).map((w) => (
                <path key={w.id} d={path(wallPolygon(below, w))} />
              ))}
              {Object.values(below.items)
                .filter((i) => i.type === 'stairs')
                .map((i) => (
                  <path key={i.id} className="stairwell" d={path(footprint(i))} />
                ))}
            </g>
          )}
          {Object.values(design.items)
            .sort((i, j) => layer(i) - layer(j))
            .map((item) => (
              <PlanItem
                key={item.id}
                item={item}
                className={isSelected('item', item.id) ? 'selected' : ''}
              />
            ))}
          {wiring && <PlanCircuits design={design} />}
          {wholeWalls(design).map(({ walls: [first, ...rest] }) => (
            <path
              key={first!.id}
              data-kind="wall"
              data-id={first!.id}
              className={`plan-wall ${isSelected('wall', first!.id) ? 'selected' : ''} ${hovered === first!.id ? 'hovered' : ''}`}
              d={[first!, ...rest].map((w) => path(wallPolygon(design, w))).join('')}
            />
          ))}
          {Object.values(design.openings).map((o) => (
            <PlanOpening
              key={o.id}
              design={design}
              opening={o}
              className={isSelected('opening', o.id) ? 'selected' : ''}
            />
          ))}
          {sunny && <PlanSun />}
          <PlanIssues />
          {ghost && <PlanOpening design={design} opening={ghost} className="ghost" />}
          {ghostItem && <PlanItem item={ghostItem} className="ghost" />}
        </g>

        {rooms.map(({ room, face, outer, holes }) => {
          const p = toScreen(labelPoint(outer, holes));
          if (zoom < 18) return null;
          return (
            <text key={room.id} className="plan-label" x={p.x} y={p.y}>
              <tspan x={p.x} className="plan-label-name">
                {room.name}
              </tspan>
              <tspan x={p.x} dy="1.35em">
                {formatArea(floorArea(design, face), units)}
              </tspan>
            </text>
          );
        })}

        <AreaLabels design={design} zoom={zoom} toScreen={toScreen} />
        {selectedArea && <AreaHandles area={selectedArea} zoom={zoom} toScreen={toScreen} />}

        {Object.values(design.notes).map((note) => (
          <PlanNote
            key={note.id}
            note={note}
            selected={isSelected('note', note.id)}
            zoom={zoom}
            units={units}
            toScreen={toScreen}
          />
        ))}

        {labelled.map(({ walls: [w], a, b, bend, length }) => (
          <Dimension
            key={w!.id}
            from={toScreen(a)}
            to={toScreen(b)}
            offset={(w!.thickness / 2 + bend) * zoom + 14}
            text={formatLength(length, units)}
            quiet={lengths && !isSelected('wall', w!.id)}
          />
        ))}

        {selectedRun && (
          <BendHandle
            id={selectedRun.walls[0]!.id}
            at={toScreen(middleOf(selectedRun))}
            away={bendAway(selectedRun, zoom)}
          />
        )}

        {tool.type === 'select' &&
          cornersToShow(design, selection, hovered).map((id) => {
            const p = toScreen(design.points[id]!);
            return (
              <circle
                key={id}
                data-kind="point"
                data-id={id}
                className={`plan-corner ${isSelected('point', id) ? 'selected' : ''}`}
                cx={p.x}
                cy={p.y}
                r={6}
              />
            );
          })}

        {tool.type === 'trace' && tool.mode === 'scale' && (
          <MarkedLine
            points={(line ?? (draft && cursor ? [draft, cursor.point] : [])).map(toScreen)}
          />
        )}

        {frame && (
          <g className="plan-draft">
            <rect {...rectangle(toScreen(frame[0]), toScreen(frame[1]))} />
          </g>
        )}

        {selectedItem && (
          <TurnHandle
            id={selectedItem.id}
            from={toScreen(selectedItem)}
            to={toScreen(
              add(
                selectedItem,
                rotate({ x: 0, y: selectedItem.depth / 2 + 26 / zoom }, selectedItem.rotation),
              ),
            )}
          />
        )}

        <PlanWalker toScreen={toScreen} toPlan={toPlan} />

        {drawing && cursor && (
          <g className="plan-draft">
            {cursor.guides.map(([from, to], i) => {
              const [p, q] = [toScreen(from), toScreen(to)];
              return <line key={i} className="plan-guide" x1={p.x} y1={p.y} x2={q.x} y2={q.y} />;
            })}
            {draft && (tool.type === 'wall' || tool.type === 'measure') && (
              <>
                <line {...ends(toScreen(draft), toScreen(cursor.point))} />
                <Dimension
                  from={toScreen(draft)}
                  to={toScreen(cursor.point)}
                  offset={16}
                  text={typed ? `${typed}▏` : formatLength(distance(draft, cursor.point), units)}
                />
              </>
            )}
            {tool.type === 'area' && (
              <DraftArea
                corners={corners.map(toScreen)}
                to={toScreen(cursor.point)}
                path={areaKind(tool.kind).width !== undefined}
                dragging={drawingFirst}
                length={formatLength(distance(draft ?? cursor.point, cursor.point), units)}
              />
            )}
            {draft && tool.type === 'room' && (
              <DraftRoom
                from={toScreen(draft)}
                to={toScreen(cursor.point)}
                width={formatLength(Math.abs(cursor.point.x - draft.x), units)}
                height={formatLength(Math.abs(cursor.point.y - draft.y), units)}
              />
            )}
            <circle
              className={cursor.target ? 'snapped' : ''}
              cx={toScreen(cursor.point).x}
              cy={toScreen(cursor.point).y}
              r={cursor.target ? 7 : 4}
            />
          </g>
        )}
      </svg>

      <div className="zoom-controls">
        <button type="button" aria-label="Zoom in" title="Zoom in" onClick={() => zoomBy(1.3)}>
          <Plus size={16} />
        </button>
        <button
          type="button"
          aria-label="Zoom out"
          title="Zoom out"
          onClick={() => zoomBy(1 / 1.3)}
        >
          <Minus size={16} />
        </button>
        <button
          type="button"
          aria-label="Fit plan to view"
          title="Fit plan to view"
          onClick={fitPlan}
        >
          <Maximize size={16} />
        </button>
        <button
          type="button"
          aria-label="Show the length of every wall"
          title="Show the length of every wall"
          aria-pressed={lengths}
          onClick={() => setLengths(!lengths)}
        >
          <RulerDimensionLine size={16} />
        </button>
      </div>
    </div>
  );
}

/**
 * Browsers move a touch to what they think was meant, which makes thin walls
 * beside furniture impossible to pick. The exact spot is right for those.
 */
function touchedElement(e: PointerEvent): Element {
  const target = e.target as Element;
  if (e.pointerType !== 'touch' || !target.closest('[data-kind="item"]')) return target;
  return document.elementFromPoint(e.clientX, e.clientY) ?? target;
}

const rectangle = (p: Point, q: Point) => ({
  x: Math.min(p.x, q.x),
  y: Math.min(p.y, q.y),
  width: Math.abs(p.x - q.x),
  height: Math.abs(p.y - q.y),
});

/** Corners of the wall or room in focus, plus the one under the pointer. */
function cornersToShow(design: Design, selection: Selection | null, hovered: string | null) {
  const ids = new Set<string>();
  const addEnds = (id: string) => {
    const walls = runOf(design, id)?.walls;
    if (walls) ids.add(walls[0]!.a).add(walls.at(-1)!.b);
  };
  const between = joints(design);
  if (selection?.kind === 'wall') addEnds(selection.id);
  if (selection?.kind === 'room') {
    design.rooms[selection.id]?.points.forEach((id) => !between.has(id) && ids.add(id));
  }
  if (selection?.kind === 'point') ids.add(selection.id);
  if (hovered) {
    addEnds(hovered);
    ids.add(hovered);
  }
  return [...ids].filter((id) => id in design.points);
}

function Grid({
  size,
  viewport: { x, y, scale: zoom },
}: {
  size: { width: number; height: number };
  viewport: { x: number; y: number; scale: number };
}) {
  const fine = zoom > 90 ? 0.1 : zoom > 24 ? 0.5 : 1;
  const coarse = fine < 1 ? 1 : 5;
  const originX = size.width / 2 - x * zoom;
  const originY = size.height / 2 - y * zoom;
  return (
    <>
      <defs>
        {[fine, coarse].map((step, i) => (
          <pattern
            key={i}
            id={`grid-${i}`}
            patternUnits="userSpaceOnUse"
            x={originX}
            y={originY}
            width={step * zoom}
            height={step * zoom}
          >
            <path
              className={`plan-grid-${i}`}
              d={`M${step * zoom} 0H0V${step * zoom}`}
              fill="none"
            />
          </pattern>
        ))}
        <pattern id="stairwell" patternUnits="userSpaceOnUse" width={0.2} height={0.2}>
          <path d="M0 0.2L0.2 0" stroke="#1b2a33" strokeOpacity={0.4} strokeWidth={0.015} />
        </pattern>
      </defs>
      <rect width="100%" height="100%" fill="url(#grid-0)" />
      <rect width="100%" height="100%" fill="url(#grid-1)" />
    </>
  );
}

function MarkedLine({ points: [from, to] }: { points: Point[] }) {
  if (!from || !to) return null;
  return (
    <g className="plan-draft">
      <line {...ends(from, to)} />
      <circle cx={from.x} cy={from.y} r={4} />
      <circle cx={to.x} cy={to.y} r={4} />
    </g>
  );
}

function TurnHandle({ id, from, to }: { id: string; from: Point; to: Point }) {
  return (
    <g className="plan-turn" data-turn={id}>
      <line {...ends(from, to)} />
      <circle cx={to.x} cy={to.y} r={7} />
      <title>Drag to rotate</title>
    </g>
  );
}

/** The middle of a wall, along its curve. */
const middleOf = ({ a, b, bend }: Run): Point =>
  add(lerp(a, b, 0.5), scale(leftOf(unit(sub(b, a))), bend));

/** From the middle of a wall to its handle on the screen, across from its length. */
const bendAway = (run: Run, zoom: number): Point =>
  scale(leftOf(unit(sub(run.b, run.a))), -((run.walls[0]!.thickness / 2) * zoom + 18));

/** Straight, half a circle, or a depth on the grid. */
function snapBend(run: Run, bend: number, tolerance: number) {
  if (Math.abs(bend) < tolerance) return 0;
  const most = mostBend(run);
  if (Math.abs(Math.abs(bend) - most) < tolerance) return Math.sign(bend) * most;
  return Math.round(bend / GRID) * GRID;
}

function BendHandle({ id, at, away }: { id: string; at: Point; away: Point }) {
  const to = add(at, away);
  return (
    <g className="plan-turn" data-bend={id}>
      <line {...ends(at, to)} />
      <circle cx={to.x} cy={to.y} r={7} />
      {/* Room for a finger. */}
      <circle className="reach" cx={to.x} cy={to.y} r={18} />
      <title>Drag to curve the wall</title>
    </g>
  );
}

interface Screen {
  zoom: number;
  toScreen: (p: Point) => Point;
}

/** Names of areas that are large enough for one. */
function AreaLabels({ design, zoom, toScreen }: Screen & { design: Design }) {
  const units = useEditor((s) => s.units);
  const areas = Object.values(design.areas);
  if (zoom < 18 || areas.length === 0) return null;
  const sizes = areaSizes(design);
  const rooms = roomShapes(design).map(({ outer }) => outer);
  return areas.map((area, i) => {
    if (area.width !== undefined || sizes[area.id]! < 4) return null;
    const others = areas.slice(i + 1).map(areaOutline);
    const p = toScreen(labelPoint(areaOutline(area), [...rooms, ...others]));
    return (
      <text key={area.id} className="plan-label" x={p.x} y={p.y}>
        <tspan x={p.x} className="plan-label-name">
          {area.name}
        </tspan>
        <tspan x={p.x} dy="1.35em">
          {formatArea(sizes[area.id]!, units)}
        </tspan>
      </text>
    );
  });
}

/** Dots to reshape an area with, and how long its sides are. */
function AreaHandles({ area, zoom, toScreen }: Screen & { area: Area }) {
  const units = useEditor((s) => s.units);
  const { points, width } = area;
  const sides = points.slice(0, width === undefined ? undefined : -1).map((a, i) => ({
    a,
    b: points[(i + 1) % points.length]!,
  }));
  return (
    <>
      {sides.map(({ a, b }, i) => {
        const middle = toScreen(lerp(a, b, 0.5));
        const length = distance(a, b);
        if (length * zoom < 36) return null;
        return (
          <g key={i}>
            <Dimension
              from={toScreen(a)}
              to={toScreen(b)}
              offset={14}
              text={formatLength(length, units)}
            />
            <circle
              className="plan-corner between"
              data-between={i}
              cx={middle.x}
              cy={middle.y}
              r={4}
            />
          </g>
        );
      })}
      {points.map((point, i) => {
        const p = toScreen(point);
        return <circle key={i} className="plan-corner" data-corner={i} cx={p.x} cy={p.y} r={6} />;
      })}
    </>
  );
}

function DraftArea(props: {
  corners: Point[];
  to: Point;
  path: boolean;
  /** The first corner is held, which makes a rectangle. */
  dragging: boolean;
  length: string;
}) {
  const { corners, to, path: open, dragging, length } = props;
  const [first] = corners;
  if (!first) return null;
  if (dragging && !open) return <rect {...rectangle(first, to)} />;
  return (
    <>
      <polyline
        className={open ? 'open' : ''}
        points={[...corners, to].map((p) => `${p.x},${p.y}`).join(' ')}
      />
      <Dimension from={corners.at(-1)!} to={to} offset={16} text={length} />
      {corners.map((p, i) => (
        <circle key={i} cx={p.x} cy={p.y} r={4} />
      ))}
    </>
  );
}

function DraftRoom(props: { from: Point; to: Point; width: string; height: string }) {
  const { from, to } = props;
  const [x1, x2] = [Math.min(from.x, to.x), Math.max(from.x, to.x)];
  const [y1, y2] = [Math.min(from.y, to.y), Math.max(from.y, to.y)];
  return (
    <>
      <rect x={x1} y={y1} width={x2 - x1} height={y2 - y1} />
      <Dimension from={{ x: x1, y: y1 }} to={{ x: x2, y: y1 }} offset={16} text={props.width} />
      <Dimension from={{ x: x1, y: y2 }} to={{ x: x1, y: y1 }} offset={16} text={props.height} />
    </>
  );
}
