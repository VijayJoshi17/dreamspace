import {
  Copy,
  FlipHorizontal2,
  FlipVertical2,
  Footprints,
  RotateCcw,
  RotateCw,
  Trash2,
  X,
} from 'lucide-react';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { itemType } from '../catalog/furniture';
import { OPENINGS, openingPreset } from '../catalog/openings';
import { mostBend, runOf } from '../model/curve';
import { distance, labelPoint } from '../model/geometry';
import {
  bendWall,
  patch,
  roomWallFinish,
  setNote,
  setRoomWalls,
  setWallLength,
  updateOpening,
  updateWall,
} from '../model/operations';
import { shapeRoof, levelAt, resizeItem } from '../catalog/placing';
import { roomUnder, UPRIGHT } from '../model/attic';
import { isDormer } from '../model/dormer';
import { roofOf } from '../model/roof';
import { floorArea, roomShapes, topology } from '../model/topology';
import type { Roof, Side } from '../model/types';
import { formatArea, formatLength } from '../model/units';
import { deleteSelection, duplicateSelection, isSelectable, turnItem } from '../store/actions';
import { useDesign } from '../store/design';
import { useEditor } from '../store/editor';
import { stepInside, useWalk } from '../store/walk';
import { AreaInspector } from './AreaInspector';
import { FinishPicker } from './FinishPicker';
import { Ideas } from './Ideas';
import { LengthField } from './NumberField';
import { PitchFields, SlopeFields } from './SlopeFields';
import { PhotoField } from './PhotoField';
import { ProductFields } from './ProductFields';
import { holdsPhoto, PHOTO } from '../catalog/photo';

const ROOM_NAMES = [
  'Living room',
  'Bedroom',
  'Kitchen',
  'Dining room',
  'Bathroom',
  'Hallway',
  'Study',
  'Utility',
  'Balcony',
];

/** Properties of whatever is selected. */
export function Inspector() {
  const design = useDesign((s) => s.design);
  const selection = useEditor((s) => s.selection);
  const exterior = useEditor((s) => s.exterior && s.view !== 'plan');
  const walking = useWalk((s) => s.walker !== null);
  // Properties would cover what the layout check is pointing at.
  const pointing = useEditor((s) => s.panel === 'check' && s.issue !== null);
  if (pointing) return null;
  if (!selection || !isSelectable(design, selection)) {
    return exterior && !walking ? <RoofInspector /> : null;
  }
  switch (selection.kind) {
    case 'wall':
      return <WallInspector id={selection.id} />;
    case 'room':
      return <RoomInspector id={selection.id} />;
    case 'opening':
      return <OpeningInspector id={selection.id} />;
    case 'point':
      return (
        <Panel title="Corner" removable>
          <p className="hint">Drag to move it. Deleting it also removes the walls it joins.</p>
        </Panel>
      );
    case 'note':
      return <NoteInspector key={selection.id} id={selection.id} />;
    case 'items':
      return <GroupInspector count={selection.ids.length} />;
    case 'area':
      return <AreaInspector id={selection.id} />;
    case 'item':
      return <ItemInspector id={selection.id} />;
  }
}

export function Panel({
  title,
  removable,
  onClose,
  children,
}: {
  title: string;
  onClose?: () => void;
  removable?: boolean;
  children: ReactNode;
}) {
  const select = useEditor((s) => s.select);
  return (
    <section className="inspector" aria-label={`${title} properties`}>
      <header>
        <h2>{title}</h2>
        {removable && (
          <button
            type="button"
            className="icon-button"
            aria-label={`Delete ${title.toLowerCase()}`}
            title="Delete"
            onClick={deleteSelection}
          >
            <Trash2 size={16} />
          </button>
        )}
        <button
          type="button"
          className="icon-button"
          aria-label="Close properties"
          title="Close"
          onClick={onClose ?? (() => select(null))}
        >
          <X size={16} />
        </button>
      </header>
      {children}
    </section>
  );
}

const ROOFS = { none: 'None', flat: 'Flat', gable: 'Gable', hip: 'Hip', shed: 'Single' } as const;

function RoofInspector() {
  const roof = roofOf(useDesign((s) => s.home));
  const applyHome = useDesign((s) => s.applyHome);
  const setExterior = useEditor((s) => s.setExterior);
  const change = (values: Partial<Roof>) => applyHome((home) => shapeRoof(home, values));
  return (
    <Panel title="Roof" onClose={() => setExterior(false)}>
      <div className="segmented" role="group" aria-label="Roof shape">
        {(Object.keys(ROOFS) as Roof['type'][]).map((type) => (
          <button
            key={type}
            type="button"
            aria-pressed={roof.type === type}
            onClick={() => change({ type })}
          >
            {ROOFS[type]}
          </button>
        ))}
      </div>
      {roof.type !== 'none' && (
        <>
          {roof.type !== 'flat' && <PitchFields />}
          <LengthField
            label="Overhang"
            value={roof.overhang}
            max={2}
            onChange={(overhang) => change({ overhang })}
          />
          {roof.type !== 'flat' && <SlopeFields />}
          <FinishPicker
            label="Covering"
            use="roof"
            value={roof.finish}
            setHome={(home, finish) => ({
              ...home,
              roof: { ...roofOf(home), finish },
            })}
          />
        </>
      )}
    </Panel>
  );
}

function WallInspector({ id }: { id: string }) {
  const design = useDesign((s) => s.design);
  const apply = useDesign((s) => s.apply);
  const selection = useEditor((s) => s.selection);
  const select = useEditor((s) => s.select);
  const units = useEditor((s) => s.units);
  const wall = design.walls[id]!;
  const run = runOf(design, id)!;
  const side = selection?.kind === 'wall' ? selection.side : undefined;
  const { faces, sides } = topology(design);
  const shapes = roomShapes(design);
  const roomOn = (s: Side) =>
    shapes.find((r) => faces.indexOf(r.face) === sides[id]![s])?.room ?? null;
  const facing = side && roomOn(side);
  // A straight wall first curves outwards.
  const outwards = sides[id]!.left !== undefined && sides[id]!.right === undefined ? -1 : 1;
  const way = Math.sign(run.bend) || outwards;

  return (
    <Panel title="Wall" removable>
      <LengthField
        label={run.bend ? 'End to end' : 'Length'}
        value={distance(run.a, run.b)}
        min={0.1}
        onChange={(v) => apply((d) => setWallLength(d, id, v))}
      />
      {run.bend !== 0 && (
        <dl className="facts">
          <dt>Along the curve</dt>
          <dd>{formatLength(run.length, units)}</dd>
        </dl>
      )}
      <LengthField
        label="Curve depth"
        value={Math.abs(run.bend)}
        max={mostBend(run)}
        onChange={(v) => apply((d) => bendWall(d, id, v * way))}
      />
      {run.bend !== 0 && (
        <button
          type="button"
          className="button"
          onClick={() => apply((d) => bendWall(d, id, -run.bend))}
        >
          Curve to the other side
        </button>
      )}
      <LengthField
        label="Height"
        value={wall.height}
        min={0.3}
        max={10}
        onChange={(height) => apply((d) => updateWall(d, id, { height }))}
      />
      <LengthField
        label="Thickness"
        value={wall.thickness}
        min={0.05}
        max={1}
        onChange={(thickness) => apply((d) => updateWall(d, id, { thickness }))}
      />
      <div className="segmented" role="group" aria-label="Side to decorate">
        {([undefined, 'left', 'right'] as const).map((s) => (
          <button
            key={s ?? 'both'}
            type="button"
            aria-pressed={side === s}
            onClick={() => select({ kind: 'wall', id, side: s })}
          >
            {s ? (roomOn(s)?.name ?? 'Outside') : 'Both'}
          </button>
        ))}
      </div>
      <FinishPicker
        label="Surface"
        use="wall"
        value={wall[side ?? 'left']}
        set={(d, finish) =>
          updateWall(d, id, side ? { [side]: finish } : { left: finish, right: finish })
        }
      />
      {facing && (
        <button
          type="button"
          className="button"
          onClick={() => apply((d) => setRoomWalls(d, facing.id, wall[side]))}
        >
          Use on all walls of this room
        </button>
      )}
    </Panel>
  );
}

function RoomInspector({ id }: { id: string }) {
  const design = useDesign((s) => s.design);
  const apply = useDesign((s) => s.apply);
  const units = useEditor((s) => s.units);
  const room = design.rooms[id]!;
  const shape = roomShapes(design).find((r) => r.room.id === id);
  const face = shape?.face;
  const top = useDesign((s) => s.home.floors.at(-1) === s.design);
  const under =
    shape && roomUnder(design, id, levelAt(design, labelPoint(shape.outer, shape.holes)));
  return (
    <Panel title="Room">
      <div className="field">
        <label htmlFor="room-name">Name</label>
        <input
          key={id + room.name}
          id="room-name"
          list="room-names"
          maxLength={80}
          defaultValue={room.name}
          onBlur={(e) => {
            const name = e.target.value.trim();
            if (name && name !== room.name) apply((d) => patch(d, 'rooms', id, { name }));
            else e.target.value = room.name;
          }}
          onKeyDown={(e) => e.key === 'Enter' && e.currentTarget.blur()}
        />
        <datalist id="room-names">
          {ROOM_NAMES.map((name) => (
            <option key={name} value={name} />
          ))}
        </datalist>
      </div>
      <dl className="facts">
        <dt>Floor area</dt>
        <dd>{face && formatArea(floorArea(design, face), units)}</dd>
        {face && under && (
          <>
            <dt>At least {formatLength(UPRIGHT, units)} high</dt>
            <dd>{formatArea(floorArea(design, face) * under.tall, units)}</dd>
          </>
        )}
      </dl>
      <p className="hint">Drag the room on the plan to move it with everything in it.</p>
      <button type="button" className="button" onClick={() => stepInside(id)}>
        <Footprints size={16} /> Step inside
      </button>
      <Tabs
        label="What to change"
        tabs={{
          Ideas: <Ideas key={id} room={room} />,
          Floor: (
            <FinishPicker
              label="Floor"
              use="floor"
              value={room.floor}
              set={(d, floor) => patch(d, 'rooms', id, { floor })}
            />
          ),
          Walls: (
            <FinishPicker
              label="All walls"
              use="wall"
              value={roomWallFinish(design, id)}
              set={(d, finish) => setRoomWalls(d, id, finish)}
            />
          ),
          Ceiling: (
            <>
              {top && <SlopeFields shape />}
              <FinishPicker
                label="Ceiling"
                use="wall"
                value={room.ceiling}
                set={(d, ceiling) => patch(d, 'rooms', id, { ceiling })}
              />
            </>
          ),
        }}
      />
    </Panel>
  );
}

function OpeningInspector({ id }: { id: string }) {
  const design = useDesign((s) => s.design);
  const apply = useDesign((s) => s.apply);
  const o = design.openings[id]!;
  const change = (values: Partial<typeof o>) => apply((d) => updateOpening(d, id, values));
  const wallHeight = design.walls[o.wall]!.height;
  const preset = openingPreset(o.style);
  return (
    <Panel title={o.kind === 'window' ? 'Window' : 'Door'} removable>
      <div className="field">
        <label htmlFor="opening-style">Style</label>
        <select
          id="opening-style"
          value={o.style}
          onChange={(e) => {
            const { kind, style } = openingPreset(e.target.value);
            change({ kind, style });
          }}
        >
          {OPENINGS.filter((p) => (p.kind === 'window') === (o.kind === 'window')).map((p) => (
            <option key={p.style} value={p.style}>
              {p.name}
            </option>
          ))}
        </select>
      </div>
      <LengthField
        label="Width"
        value={o.width}
        min={0.3}
        max={20}
        onChange={(width) => change({ width })}
      />
      <LengthField
        label="Height"
        value={o.height}
        min={0.3}
        max={wallHeight - o.sill}
        onChange={(height) => change({ height })}
      />
      {o.kind === 'window' && (
        <LengthField
          label="Above floor"
          value={o.sill}
          max={wallHeight - o.height}
          onChange={(sill) => change({ sill })}
        />
      )}
      {preset.hinged && (
        <div className="button-row">
          {preset.style !== 'double' && (
            <button
              type="button"
              className="button"
              onClick={() => change({ hinge: o.hinge === 'start' ? 'end' : 'start' })}
            >
              <FlipHorizontal2 size={16} /> Hinge side
            </button>
          )}
          <button
            type="button"
            className="button"
            onClick={() => change({ swing: o.swing === 'left' ? 'right' : 'left' })}
          >
            <FlipVertical2 size={16} /> Swing side
          </button>
        </div>
      )}
      {o.kind !== 'opening' && (
        <FinishPicker
          label="Frame"
          use="object"
          value={o.frame}
          set={(d, frame) => updateOpening(d, id, { frame })}
        />
      )}
    </Panel>
  );
}

const TEXT_SIZES = { Small: 0.16, Medium: 0.25, Large: 0.45 };

function NoteInspector({ id }: { id: string }) {
  const note = useDesign((s) => s.design.notes[id]!);
  const apply = useDesign((s) => s.apply);
  const units = useEditor((s) => s.units);
  const field = useRef<HTMLInputElement>(null);
  // The click that places a text takes the focus once it is done.
  useEffect(() => {
    const timer = setTimeout(() => field.current?.select(), 50);
    return () => clearTimeout(timer);
  }, []);
  if (note.kind === 'dimension') {
    return (
      <Panel title="Dimension" removable>
        <dl className="facts">
          <dt>Length</dt>
          <dd>{formatLength(distance(note.a, note.b), units)}</dd>
        </dl>
      </Panel>
    );
  }
  return (
    <Panel title="Text" removable>
      <input
        ref={field}
        aria-label="Text"
        maxLength={200}
        defaultValue={note.text}
        onBlur={(e) => {
          const text = e.target.value.trim();
          if (text && text !== note.text) apply((d) => setNote(d, { ...note, text }));
          else e.target.value = note.text;
        }}
        onKeyDown={(e) => e.key === 'Enter' && e.currentTarget.blur()}
      />
      <div className="segmented" role="group" aria-label="Text size">
        {Object.entries(TEXT_SIZES).map(([name, size]) => (
          <button
            key={name}
            type="button"
            aria-pressed={note.size === size}
            onClick={() => apply((d) => setNote(d, { ...note, size }))}
          >
            {name}
          </button>
        ))}
      </div>
    </Panel>
  );
}

function ItemInspector({ id }: { id: string }) {
  const item = useDesign((s) => s.design.items[id]!);
  const apply = useDesign((s) => s.apply);
  const type = itemType(item.type);
  const change = (values: Partial<typeof item>) => apply((d) => patch(d, 'items', id, values));
  const size = (key: 'width' | 'depth' | 'height', label: string) => (
    <LengthField
      label={label}
      value={item[key]}
      min={0.01}
      max={12}
      onChange={(value) => apply((d) => resizeItem(d, id, { [key]: value }))}
    />
  );
  return (
    <Panel title={item.product?.name ?? type?.name ?? 'Item'} removable>
      {holdsPhoto(type) && <PhotoField key={`photo ${id}`} item={item} />}
      {size('width', 'Width')}
      {!isDormer(item) && size('depth', 'Depth')}
      {size('height', 'Height')}
      {isDormer(item) ? (
        <p className="hint">Drag it up or down the slope. How far it goes back follows the roof.</p>
      ) : (
        <LengthField
          label="Above floor"
          value={item.elevation}
          max={12}
          onChange={(elevation) => change({ elevation })}
        />
      )}
      <ArrangeButtons />
      <ProductFields key={id} item={item} />
      {type && (
        <Tabs
          key={item.type}
          label="Part to decorate"
          tabs={Object.fromEntries(
            Object.entries(type.slots)
              .filter(([slot]) => slot !== PHOTO)
              .map(([slot, { label, finish }]) => [
                label,
                <FinishPicker
                  key={slot}
                  label={label}
                  use="object"
                  value={item.finishes[slot] ?? finish}
                  set={(d, chosen) => {
                    const finishes = { ...d.items[id]?.finishes, [slot]: chosen };
                    return patch(d, 'items', id, { finishes });
                  }}
                />,
              ]),
          )}
        />
      )}
    </Panel>
  );
}

function GroupInspector({ count }: { count: number }) {
  return (
    <Panel title={`${count} items`} removable>
      <p className="hint">Drag any of them to move them together.</p>
      <ArrangeButtons />
    </Panel>
  );
}

function ArrangeButtons() {
  return (
    <div className="button-row">
      <button
        type="button"
        className="button"
        title="Rotate left (Q)"
        aria-label="Rotate left"
        onClick={() => turnItem(-Math.PI / 4)}
      >
        <RotateCcw size={16} />
      </button>
      <button
        type="button"
        className="button"
        title="Rotate right (E)"
        aria-label="Rotate right"
        onClick={() => turnItem(Math.PI / 4)}
      >
        <RotateCw size={16} />
      </button>
      <button
        type="button"
        className="button"
        title="Duplicate (Ctrl+D)"
        aria-label="Duplicate"
        onClick={duplicateSelection}
      >
        <Copy size={16} />
      </button>
    </div>
  );
}

/** Shows one of several pickers at a time. */
export function Tabs({ label, tabs }: { label: string; tabs: Record<string, ReactNode> }) {
  const names = Object.keys(tabs);
  const [chosen, choose] = useState(names[0]!);
  return (
    <>
      {names.length > 1 && (
        <div className="chips" role="group" aria-label={label}>
          {names.map((name) => (
            <button
              key={name}
              type="button"
              aria-pressed={name === chosen}
              onClick={() => choose(name)}
            >
              {name}
            </button>
          ))}
        </div>
      )}
      {tabs[chosen]}
    </>
  );
}
