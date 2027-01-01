import { Plus, Trash2 } from 'lucide-react';
import { useState } from 'react';
import { addFloor, removeFloor } from '../model/home';
import { edit } from '../model/operations';
import { useDesign } from '../store/design';
import { useEditor } from '../store/editor';

/** The floors of the home, highest first. */
export function FloorSwitcher() {
  const floors = useDesign((s) => s.home.floors);
  const current = useDesign((s) => s.design);
  const { apply, applyHome, goToFloor } = useDesign.getState();
  const select = useEditor((s) => s.select);
  const [editing, setEditing] = useState(false);

  const rename = (name: string) => {
    setEditing(false);
    if (name) apply((d) => edit(d, (draft) => void (draft.name = name)));
  };

  return (
    <nav className="floors" aria-label="Floors">
      <button
        type="button"
        onClick={() => {
          select(null);
          setEditing(false);
          applyHome(addFloor, (home) => home.floors.at(-1)!);
        }}
      >
        <Plus size={15} /> Add floor
      </button>
      {[...floors].reverse().map((floor) =>
        editing && floor === current ? (
          <div key={floor.id} className="edit">
            <input
              autoFocus
              aria-label="Floor name"
              maxLength={40}
              defaultValue={floor.name}
              onFocus={(e) => e.target.select()}
              onBlur={(e) => rename(e.target.value.trim())}
              onKeyDown={(e) => {
                if (e.key === 'Enter') e.currentTarget.blur();
                if (e.key === 'Escape') setEditing(false);
              }}
            />
            {floors.length > 1 && (
              <button
                type="button"
                className="icon-button"
                aria-label={`Delete ${floor.name}`}
                title="Delete this floor"
                // Runs before the field loses focus and closes.
                onPointerDown={(e) => e.preventDefault()}
                onClick={() => {
                  select(null);
                  setEditing(false);
                  applyHome((home) => removeFloor(home, floor.id));
                }}
              >
                <Trash2 size={15} />
              </button>
            )}
          </div>
        ) : (
          <button
            key={floor.id}
            type="button"
            aria-current={floor === current}
            title={floor === current ? 'Rename or delete' : undefined}
            onClick={() => {
              if (floor === current) return setEditing(true);
              select(null);
              setEditing(false);
              goToFloor(floor.id);
            }}
          >
            {floor.name}
          </button>
        ),
      )}
    </nav>
  );
}
