import { CircleCheck, Lightbulb, TriangleAlert, WandSparkles } from 'lucide-react';
import { useDeferredValue, useMemo, type ReactNode } from 'react';
import { checkPower, wireRoom, type RoomPower } from '../catalog/electrical';
import { useDesign } from '../store/design';
import { useEditor } from '../store/editor';

/** Sockets, switches and lights: what every room has and what it lacks. */
export function PowerPanel({ tiles }: { tiles: ReactNode }) {
  // While something is dragged, moving it comes first.
  const design = useDeferredValue(useDesign((s) => s.design));
  const apply = useDesign((s) => s.apply);
  const rooms = useMemo(() => checkPower(design), [design]);

  return (
    <div className="power">
      {rooms.length === 0 ? (
        <p className="hint">Draw a room first, then plan its sockets and lights here.</p>
      ) : (
        <>
          <p className="hint">
            Adds what is missing beside doors, beds, desks, screens and appliances. What you placed
            stays.
          </p>
          <button
            type="button"
            className="button primary"
            disabled={rooms.every((r) => r.notes.length === 0 && r.sockets >= r.wanted)}
            onClick={() => apply((d) => Object.keys(d.rooms).reduce(wireRoom, d))}
          >
            <WandSparkles size={16} /> Plan this floor
          </button>
          <ul className="rooms">
            {rooms.map((r) => (
              <RoomRow key={r.room} power={r} />
            ))}
          </ul>
        </>
      )}
      <h3>Add by hand</h3>
      <div className="tiles">{tiles}</div>
      <p className="hint small">
        Recommendations, not regulations. Rules differ between countries, so let an electrician
        check and install it.
      </p>
    </div>
  );
}

function RoomRow({ power }: { power: RoomPower }) {
  const { room, name, sockets, wanted, lux, notes } = power;
  const apply = useDesign((s) => s.apply);
  const { select, selectItems } = useEditor.getState();
  const fine = notes.length === 0;
  return (
    <li>
      <header>
        <button type="button" className="name" onClick={() => select({ kind: 'room', id: room })}>
          {name}
        </button>
        {fine ? (
          <CircleCheck size={16} aria-label="Nothing missing" />
        ) : (
          <button
            type="button"
            className="button"
            aria-label={`Plan the ${name.toLowerCase()}`}
            onClick={() => apply((d) => wireRoom(d, room))}
          >
            <WandSparkles size={16} /> Plan
          </button>
        )}
      </header>
      <small>
        {sockets} {sockets === 1 ? 'socket' : 'sockets'}
        {sockets < wanted && `, ${wanted} recommended`} · about {lux} lux
      </small>
      {notes.map(({ level, text, items }) => {
        const Icon = level === 'problem' ? TriangleAlert : Lightbulb;
        const content = (
          <>
            <Icon size={12} aria-label={level === 'problem' ? 'Problem' : 'Suggestion'} /> {text}
          </>
        );
        return items.length > 0 ? (
          <button
            key={text}
            type="button"
            className={`note ${level}`}
            onClick={() => selectItems(items)}
          >
            {content}
          </button>
        ) : (
          <p key={text} className={`note ${level}`}>
            {content}
          </p>
        );
      })}
    </li>
  );
}
