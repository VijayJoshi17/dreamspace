import { ImageUp, Move, Ruler, Trash2 } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { rescaleTrace } from '../model/trace';
import { formatLength, parseLength } from '../model/units';
import { useDesign } from '../store/design';
import { useEditor } from '../store/editor';
import { addTrace } from '../store/actions';

/** A picture of an existing plan to draw over. */
export function TracePanel() {
  const trace = useDesign((s) => s.design.trace);
  const { apply, preview, commit } = useDesign.getState();
  const tool = useEditor((s) => s.tool);
  const setTool = useEditor((s) => s.setTool);
  const file = useRef<HTMLInputElement>(null);
  const [error, setError] = useState<string | null>(null);
  const mode = tool.type === 'trace' ? tool.mode : null;

  return (
    <>
      <p className="hint">Draw over a picture of an existing floor plan.</p>
      <button type="button" className="button" onClick={() => file.current!.click()}>
        <ImageUp size={16} /> {trace ? 'Use another picture' : 'Choose a picture'}
      </button>
      <input
        ref={file}
        type="file"
        hidden
        accept="image/*"
        aria-label="Picture of a plan"
        onChange={(e) => {
          const chosen = e.target.files?.[0];
          e.target.value = '';
          if (!chosen) return;
          setError(null);
          addTrace(chosen).catch(() => setError('This picture cannot be read.'));
        }}
      />
      {error && (
        <p className="error" role="alert">
          {error}
        </p>
      )}
      {trace && (
        <>
          <button
            type="button"
            className="button"
            aria-pressed={mode === 'scale'}
            onClick={() => setTool({ type: 'trace', mode: 'scale' })}
          >
            <Ruler size={16} /> Set the scale
          </button>
          {mode === 'scale' && <ScaleForm />}
          <button
            type="button"
            className="button"
            aria-pressed={mode === 'move'}
            onClick={() => setTool({ type: 'trace', mode: 'move' })}
          >
            <Move size={16} /> Move it
          </button>
          <label className="slider">
            Visibility
            <input
              type="range"
              min={0}
              max={1}
              step={0.05}
              value={trace.opacity}
              onChange={(e) => {
                const opacity = Number(e.target.value);
                preview((d) => (d.trace ? { ...d, trace: { ...d.trace, opacity } } : d));
              }}
              onPointerUp={commit}
              onKeyUp={commit}
              onBlur={commit}
            />
          </label>
          <button
            type="button"
            className="button"
            onClick={() => {
              setTool({ type: 'select' });
              apply((d) => ({ ...d, trace: undefined }));
            }}
          >
            <Trash2 size={16} /> Remove
          </button>
        </>
      )}
    </>
  );
}

/** Asks how long the marked line is in reality. */
function ScaleForm() {
  const units = useEditor((s) => s.units);
  const line = useEditor((s) => s.line);
  const setTool = useEditor((s) => s.setTool);
  const apply = useDesign((s) => s.apply);
  const [text, setText] = useState('');
  const length = parseLength(text, units);
  const input = useRef<HTMLInputElement>(null);
  // The click that ends the line takes the focus once it is done.
  useEffect(() => {
    const timer = setTimeout(() => input.current?.focus(), 50);
    return () => clearTimeout(timer);
  }, [line]);
  if (!line) {
    return (
      <p className="hint">Click both ends of something whose length you know, such as a wall.</p>
    );
  }
  const [from, to] = line;
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        if (!length || length < 0.05) return;
        apply((d) => rescaleTrace(d, from, to, length));
        setTool({ type: 'select' });
      }}
    >
      <label>
        Real length of that line
        <input
          ref={input}
          value={text}
          placeholder={formatLength(3.5, units)}
          onChange={(e) => setText(e.target.value)}
        />
      </label>
      <button type="submit" className="button" disabled={!length || length < 0.05}>
        Apply
      </button>
    </form>
  );
}
