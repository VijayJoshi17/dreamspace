import { Trash2, X } from 'lucide-react';
import type { ReactNode } from 'react';
import { patch, setWallLength, updateWall, wallLength } from '../model/operations';
import { floorArea, topology } from '../model/topology';
import { formatArea } from '../model/units';
import { deleteSelection, isSelectable } from '../store/actions';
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
    case 'point':
      return (
        <Panel title="Corner" removable>
          <p className="hint">Drag to move it. Deleting it also removes the walls it joins.</p>
        </Panel>
      );
    default:
      return null;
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
  const face = topology(design).faces.find((f) => f.points.every((p, i) => p === room.points[i]));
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
