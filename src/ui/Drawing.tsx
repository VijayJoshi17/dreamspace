import { useEffect, useState } from 'react';

/** A drawing as a picture of its own, so that its styles stay out of the app. */
export function Drawing({ draw, alt, empty }: { draw: () => string; alt: string; empty: string }) {
  const [src, setSrc] = useState<string | null>(null);
  useEffect(() => {
    // Not while the app itself is being drawn.
    const timer = setTimeout(() => {
      try {
        const svg = draw();
        setSrc(svg && `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`);
      } catch {
        setSrc('');
      }
    });
    return () => clearTimeout(timer);
  }, [draw]);
  return (
    <div className="sheet">
      {src ? <img src={src} alt={alt} /> : src === '' && <p className="hint">{empty}</p>}
    </div>
  );
}
