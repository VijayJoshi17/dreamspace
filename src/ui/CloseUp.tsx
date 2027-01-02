import { Pencil, X } from 'lucide-react';
import { itemType } from '../catalog/furniture';
import { formatLength } from '../model/units';
import { useDesign } from '../store/design';
import { useEditor } from '../store/editor';
import { stepBack, useWalk } from '../store/walk';

/** What someone in the home is having a close look at. */
export function CloseUp() {
  const id = useWalk((s) => s.focus);
  const item = useDesign((s) => (id ? s.design.items[id] : undefined));
  const units = useEditor((s) => s.units);
  const editing = useEditor((s) => s.selection?.kind === 'item' && s.selection.id === id);
  const selectItems = useEditor((s) => s.selectItems);
  const type = item && itemType(item.type);
  if (!item || !type) return null;
  const size = [item.width, item.depth, item.height].map((m) => formatLength(m, units)).join(' × ');
  return (
    <div className="close-up" role="status">
      <div>
        <strong>{item.product?.name ?? type.name}</strong>
        <small>{size}</small>
      </div>
      <button
        type="button"
        className="button"
        aria-pressed={editing}
        onClick={() => selectItems(editing ? [] : [item.id])}
      >
        <Pencil size={16} /> Change
      </button>
      <button
        type="button"
        className="icon-button"
        aria-label="Step back"
        title="Step back (Esc)"
        onClick={() => {
          selectItems([]);
          stepBack();
        }}
      >
        <X size={16} />
      </button>
    </div>
  );
}
