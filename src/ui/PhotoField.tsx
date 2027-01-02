import { ImageUp } from 'lucide-react';
import { useRef, useState } from 'react';
import { patch } from '../model/operations';
import type { Item } from '../model/types';
import { addPhoto } from '../store/actions';
import { useDesign } from '../store/design';

/** Chooses what is in a picture frame. */
export function PhotoField({ item }: { item: Item }) {
  const apply = useDesign((s) => s.apply);
  const file = useRef<HTMLInputElement>(null);
  const [error, setError] = useState(false);
  return (
    <div className="photo-field">
      {item.photo && <img src={item.photo} alt="Your picture" />}
      <div className="button-row">
        <button
          type="button"
          className={`button ${item.photo ? '' : 'primary'}`}
          onClick={() => file.current!.click()}
        >
          <ImageUp size={16} /> {item.photo ? 'Change' : 'Choose a picture'}
        </button>
        {item.photo && (
          <button
            type="button"
            className="button"
            onClick={() => apply((d) => patch(d, 'items', item.id, { photo: undefined }))}
          >
            Take out
          </button>
        )}
      </div>
      <input
        ref={file}
        type="file"
        hidden
        accept="image/*"
        aria-label="Picture for this frame"
        onChange={(e) => {
          const chosen = e.target.files?.[0];
          e.target.value = '';
          if (!chosen) return;
          setError(false);
          addPhoto(item.id, chosen).catch(() => setError(true));
        }}
      />
      {error && (
        <p className="error" role="alert">
          This picture cannot be read. Try a JPEG or PNG.
        </p>
      )}
    </div>
  );
}
