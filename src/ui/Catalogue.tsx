import { Search, X } from 'lucide-react';
import { useState, type ReactNode } from 'react';
import { CATEGORIES, ITEMS, searchItems, type Category, type ItemType } from '../catalog/furniture';
import { OPENINGS, type OpeningPreset } from '../catalog/openings';
import { formatLength } from '../model/units';
import { addInRoom } from '../store/actions';
import { useEditor } from '../store/editor';
import { TracePanel } from './TracePanel';
import { useThumbnail } from './useThumbnail';

/** Things that can be added to the design, beside the tool rail. */
export function Catalogue() {
  const panel = useEditor((s) => s.panel);
  if (panel === 'furniture') return <FurniturePanel />;
  if (panel === 'doors') {
    return <OpeningPanel title="Doors" items={OPENINGS.filter((o) => o.kind !== 'window')} />;
  }
  if (panel === 'windows') {
    return <OpeningPanel title="Windows" items={OPENINGS.filter((o) => o.kind === 'window')} />;
  }
  if (panel === 'trace') {
    return (
      <CataloguePanel title="Trace">
        <TracePanel />
      </CataloguePanel>
    );
  }
  return null;
}

function CataloguePanel({ title, children }: { title: string; children: ReactNode }) {
  const setPanel = useEditor((s) => s.setPanel);
  return (
    <aside className="catalogue" aria-label={title}>
      <header>
        <h2>{title}</h2>
        <button
          type="button"
          className="icon-button"
          aria-label={`Close ${title.toLowerCase()}`}
          onClick={() => setPanel(null)}
        >
          <X size={16} />
        </button>
      </header>
      {children}
    </aside>
  );
}

function OpeningPanel({ title, items }: { title: string; items: OpeningPreset[] }) {
  const { tool, setTool, units } = useEditor();
  return (
    <CataloguePanel title={title}>
      <p className="hint">Choose one, then click a wall.</p>
      <div className="tiles">
        {items.map((o) => (
          <button
            key={o.style}
            type="button"
            className="tile"
            aria-pressed={tool.type === 'opening' && tool.style === o.style}
            onClick={() => setTool({ type: 'opening', style: o.style })}
          >
            <Elevation preset={o} />
            <span>{o.name}</span>
            <small>
              {formatLength(o.width, units)} × {formatLength(o.height, units)}
            </small>
          </button>
        ))}
      </div>
    </CataloguePanel>
  );
}

function FurniturePanel() {
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState<Category>('Living');
  const items = query.trim() ? searchItems(query) : ITEMS.filter((i) => i.category === category);
  return (
    <CataloguePanel title="Furnish">
      <div className="search">
        <Search size={16} aria-hidden="true" />
        <input
          type="search"
          placeholder="Search"
          aria-label="Search the catalogue"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
        />
      </div>
      {!query.trim() && (
        <div className="chips" role="group" aria-label="Category">
          {CATEGORIES.map((c) => (
            <button
              key={c}
              type="button"
              aria-pressed={c === category}
              onClick={() => setCategory(c)}
            >
              {c}
            </button>
          ))}
        </div>
      )}
      {items.length === 0 && <p className="hint">Nothing matches “{query}”.</p>}
      <div className="tiles">
        {items.map((item) => (
          <ItemTile key={item.id} item={item} />
        ))}
      </div>
    </CataloguePanel>
  );
}

function ItemTile({ item }: { item: ItemType }) {
  const placing = useEditor((s) => s.tool.type === 'item' && s.tool.item.type === item.id);
  const startPlacing = useEditor((s) => s.startPlacing);
  const image = useThumbnail(item);
  return (
    <button
      type="button"
      className="tile"
      aria-pressed={placing}
      // From the keyboard there is no pointer to choose a place with.
      onClick={(e) => (e.detail === 0 ? addInRoom(item.id) : startPlacing(item.id))}
    >
      <span className="thumbnail">{image && <img src={image} alt="" />}</span>
      <span>{item.name}</span>
    </button>
  );
}

/** A front view of a door or window. */
function Elevation({ preset: o }: { preset: OpeningPreset }) {
  const [w, h] = [o.width, o.height];
  const inset = 0.08;
  const lines: string[] = [];
  const box = (x: number, y: number, width: number, height: number) =>
    `M${x} ${y}h${width}v${height}h${-width}Z`;
  if (o.style === 'passage') {
    lines.push(`M0 ${h}V0H${w}V${h}`);
  } else {
    lines.push(box(0, 0, w, h));
    const columns = ['double', 'sliding', 'twin'].includes(o.style) ? 2 : 1;
    for (let i = 0; i < columns; i++) {
      const width = w / columns - inset * 2;
      const x = (w / columns) * i + inset;
      if (o.style === 'panel') {
        lines.push(box(x + 0.06, 0.2, width - 0.12, 0.7), box(x + 0.06, 1.1, width - 0.12, 0.8));
      } else lines.push(box(x, inset, width, h - inset * 2));
      if (o.style === 'glazed' || o.style === 'double') {
        for (const k of [1, 2, 3]) lines.push(`M${x} ${(h * k) / 4}h${width}`);
      }
      if (o.style === 'grid') {
        for (const k of [1, 2]) {
          lines.push(`M${x} ${(h * k) / 3}h${width}`, `M${(w * k) / 3} ${inset}V${h - inset}`);
        }
      }
    }
  }
  return (
    <svg
      className="elevation"
      viewBox={`${-(2.6 - w) / 2} ${-(2.6 - h) / 2} 2.6 2.6`}
      aria-hidden="true"
    >
      <path d={lines.join('')} />
    </svg>
  );
}
