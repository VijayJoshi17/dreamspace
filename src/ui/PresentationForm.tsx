import { ChevronLeft, Printer } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { printPages } from '../plan/exportPlan';
import { Presentation, type Include, type Pictures } from '../plan/Presentation';
import { useDesign } from '../store/design';
import { useEditor } from '../store/editor';

const PARTS: Record<keyof Include, string> = {
  pictures: 'Pictures of the home and its rooms',
  plans: 'Plans to scale, with sizes and finishes',
  list: 'Shopping list',
  prices: 'Prices in the shopping list',
};

/** Chooses what goes into a presentation, then makes it. */
export function PresentationForm({ onBack }: { onBack: () => void }) {
  const [include, setInclude] = useState<Include>({
    pictures: true,
    plans: true,
    list: true,
    prices: true,
  });
  const [progress, setProgress] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const closed = useRef(false);
  useEffect(() => {
    closed.current = false;
    return () => void (closed.current = true);
  }, []);
  /** Closing the window stops the work, and everything goes back to how it was. */
  const report = (text: string) => {
    if (closed.current) throw new Error('Stopped');
    setProgress(text);
  };

  const make = async () => {
    if (progress !== null) return;
    setError(null);
    setProgress('One moment…');
    try {
      let pictures: Pictures = { cover: null, rooms: [] };
      if (include.pictures) {
        const { photograph } = await import('../scene/photos');
        pictures = await photograph(report);
      }
      report('Opening the print window');
      const { home } = useDesign.getState();
      const { units } = useEditor.getState();
      await printPages(
        <Presentation home={home} units={units} include={include} pictures={pictures} />,
      );
      // The print window may still need the pictures for a while.
      const { release } = await import('../scene/photos');
      setTimeout(() => release(pictures), 600_000);
    } catch (e) {
      setError((e as Error).message);
    }
    setProgress(null);
  };

  return (
    <div className="presentation">
      <p className="hint">
        A booklet to show to family or a builder. To keep it as a file, choose “Save as PDF” in the
        print window.
      </p>
      {(Object.keys(PARTS) as (keyof Include)[]).map((key) => (
        <label className="check" key={key}>
          <input
            type="checkbox"
            checked={include[key] && (key !== 'prices' || include.list)}
            disabled={key === 'prices' && !include.list}
            onChange={(e) => setInclude({ ...include, [key]: e.target.checked })}
          />
          {PARTS[key]}
        </label>
      ))}
      <div className="button-row">
        <button type="button" className="button" onClick={onBack} disabled={progress !== null}>
          <ChevronLeft size={16} /> Back
        </button>
        <button
          type="button"
          className="button primary"
          aria-disabled={progress !== null}
          onClick={() => void make()}
        >
          <Printer size={16} /> Make presentation
        </button>
      </div>
      <p role="status" className="hint">
        {progress}
      </p>
      {error && (
        <p className="error" role="alert">
          {error}
        </p>
      )}
    </div>
  );
}
