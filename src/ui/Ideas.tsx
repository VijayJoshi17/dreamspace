import { CookingPot, WandSparkles } from 'lucide-react';
import { useState } from 'react';
import { furnishRoom, ROOM_KINDS, roomKind, type RoomKind } from '../catalog/furnish';
import { finishColor } from '../catalog/materials';
import { STYLES, styleRoom, type Style } from '../catalog/styles';
import type { Room } from '../model/types';
import { useDesign } from '../store/design';
import { useEditor } from '../store/editor';

/** Furnishes and decorates a room with one click. */
export function Ideas({ room }: { room: Room }) {
  const apply = useDesign((s) => s.apply);
  const applyHome = useDesign((s) => s.applyHome);
  const [chosen, setChosen] = useState<RoomKind | null>(null);
  const [everywhere, setEverywhere] = useState(false);
  const kind = chosen ?? roomKind(room.name) ?? 'living';

  const use = (style: Style) => {
    if (!everywhere) return apply((d) => styleRoom(d, room.id, style));
    applyHome((home) => ({
      ...home,
      floors: home.floors.map((floor) =>
        Object.keys(floor.rooms).reduce((d, id) => styleRoom(d, id, style), floor),
      ),
    }));
  };

  return (
    <>
      <div className="ideas">
        <select
          aria-label="Kind of room"
          value={kind}
          onChange={(e) => setChosen(e.target.value as RoomKind)}
        >
          {Object.entries(ROOM_KINDS).map(([id, name]) => (
            <option key={id} value={id}>
              {name}
            </option>
          ))}
        </select>
        <button
          type="button"
          className="button"
          title="Replaces the furniture in this room"
          onClick={() => apply((d) => furnishRoom(d, room.id, kind))}
        >
          <WandSparkles size={16} /> Furnish
        </button>
      </div>
      {kind === 'kitchen' && (
        <button
          type="button"
          className="button"
          onClick={() => useEditor.getState().setPanel('kitchen')}
        >
          <CookingPot size={16} /> Plan a fitted kitchen
        </button>
      )}
      <fieldset className="finish">
        <legend>Style</legend>
        <div className="styles">
          {STYLES.map((style) => (
            <button key={style.id} type="button" onClick={() => use(style)}>
              <span aria-hidden="true">
                {[style.walls, style.fabric, style.accent, style.floor].map((finish, i) => (
                  <i key={i} style={{ background: finishColor(finish) }} />
                ))}
              </span>
              {style.name}
            </button>
          ))}
        </div>
        <label className="check">
          <input
            type="checkbox"
            checked={everywhere}
            onChange={(e) => setEverywhere(e.target.checked)}
          />
          In the whole home
        </label>
      </fieldset>
    </>
  );
}
