import { Copy, FlipHorizontal2, FlipVertical2, RotateCcw, RotateCw, Trash2, X } from 'lucide-react';
import type { ReactNode } from 'react';
import { itemType } from '../catalog/furniture';
import { OPENINGS, openingPreset } from '../catalog/openings';
import { patch, setWallLength, updateOpening, updateWall, wallLength } from '../model/operations';
import { floorArea, roomShapes } from '../model/topology';
import { formatArea } from '../model/units';
import { deleteSelection, duplicateSelection, isSelectable, turnItem } from '../store/actions';
import { useDesign } from '../store/design';
import { useEditor } from '../store/editor';
import { LengthField } from './NumberField';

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
  if (!selection || !isSelectable(design, selection)) return null;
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
    case 'item':
      return <ItemInspector id={selection.id} />;
  }
}

function Panel({
  title,
  removable,
  children,
}: {
  title: string;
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
          onClick={() => select(null)}
        >
          <X size={16} />
        </button>
      </header>
      {children}
    </section>
  );
}

function WallInspector({ id }: { id: string }) {
  const design = useDesign((s) => s.design);
  const apply = useDesign((s) => s.apply);
  const wall = design.walls[id]!;
  return (
    <Panel title="Wall" removable>
      <LengthField
        label="Length"
        value={wallLength(design, wall)}
        min={0.1}
        onChange={(v) => apply((d) => setWallLength(d, id, v))}
      />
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
    </Panel>
  );
}

function RoomInspector({ id }: { id: string }) {
  const design = useDesign((s) => s.design);
  const apply = useDesign((s) => s.apply);
  const units = useEditor((s) => s.units);
  const room = design.rooms[id]!;
  const face = roomShapes(design).find((r) => r.room.id === id)?.face;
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
      </dl>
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
    </Panel>
  );
}

function ItemInspector({ id }: { id: string }) {
  const item = useDesign((s) => s.design.items[id]!);
  const apply = useDesign((s) => s.apply);
  const change = (values: Partial<typeof item>) => apply((d) => patch(d, 'items', id, values));
  const size = (key: 'width' | 'depth' | 'height', label: string) => (
    <LengthField
      label={label}
      value={item[key]}
      min={0.01}
      max={12}
      onChange={(value) => change({ [key]: value })}
    />
  );
  return (
    <Panel title={itemType(item.type)?.name ?? 'Item'} removable>
      {size('width', 'Width')}
      {size('depth', 'Depth')}
      {size('height', 'Height')}
      <LengthField
        label="Above floor"
        value={item.elevation}
        max={12}
        onChange={(elevation) => change({ elevation })}
      />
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
    </Panel>
  );
}
