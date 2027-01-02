import { ChevronLeft, CookingPot, Search, X } from 'lucide-react';
import { Fragment, useRef, useState, type ReactNode } from 'react';
import { flushSync } from 'react-dom';
import {
  CATEGORIES,
  ITEMS,
  itemType,
  searchItems,
  type Category,
  type ItemType,
} from '../catalog/furniture';
import { OPENINGS, type OpeningPreset } from '../catalog/openings';
import { formatLength } from '../model/units';
import { addInRoom } from '../store/actions';
import { useEditor } from '../store/editor';
import { CheckPanel } from './CheckPanel';
import { GardenPanel } from './GardenPanel';
import { KitchenPanel } from './KitchenPanel';
import { PowerPanel } from './PowerPanel';
import { SunPanel } from './SunPanel';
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
  if (panel === 'kitchen') {
    return (
      <CataloguePanel title="Plan a kitchen">
        <KitchenPanel />
      </CataloguePanel>
    );
  }
  if (panel === 'power') {
    return (
      <CataloguePanel title="Electrical">
        <PowerPanel
          tiles={ITEMS.filter((i) => i.category === 'Electrical').map((item) => (
            <ItemTile key={item.id} item={item} />
          ))}
        />
      </CataloguePanel>
    );
  }
  if (panel === 'check') {
    return (
      <CataloguePanel title="Layout check">
        <CheckPanel />
      </CataloguePanel>
    );
  }
  if (panel === 'sun') {
    return (
      <CataloguePanel title="Sunlight">
        <SunPanel />
      </CataloguePanel>
    );
  }
  if (panel === 'garden') {
    return (
      <CataloguePanel title="Garden">
        <GardenPanel />
      </CataloguePanel>
    );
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

interface PanelProps {
  title: string;
  onBack?: () => void;
  children: ReactNode;
}

function CataloguePanel({ title, onBack, children }: PanelProps) {
  const setPanel = useEditor((s) => s.setPanel);
  return (
    <aside className="catalogue" aria-label={title}>
      <header>
        {onBack && (
          <button
            type="button"
            className="icon-button back"
            aria-label="All categories"
            title="All categories"
            onClick={onBack}
          >
            <ChevronLeft size={16} />
          </button>
        )}
        <h2>{title}</h2>
        <button
          type="button"
          className="icon-button"
          aria-label="Close panel"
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
      <p className="hint">Choose one, then click a wall</p>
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

/** The piece that stands for each category in the overview. */
const COVERS: Record<Category, string> = {
  Living: 'sofa',
  Bedroom: 'double-bed',
  Kids: 'bunk-bed',
  Dining: 'spindle-chair',
  Kitchen: 'retro-fridge',
  Bathroom: 'freestanding-tub',
  Laundry: 'washer',
  Office: 'desk',
  Hobbies: 'guitar',
  Lighting: 'tripod-lamp',
  Decor: 'flowers',
  Plants: 'plant',
  Textiles: 'berber-rug',
  Outdoor: 'adirondack',
  Structure: 'fireplace',
  Electrical: 'double-socket',
};

function FurniturePanel() {
  const [query, setQuery] = useState('');
  const category = useEditor((s) => s.category);
  const setCategory = useEditor((s) => s.setCategory);
  const tiles = useRef<HTMLDivElement>(null);
  /** Moves the focus along with what is shown, or the keyboard would have to start over. */
  const go = (to: Category | null) => {
    flushSync(() => setCategory(to));
    const all = tiles.current?.querySelectorAll('button');
    all?.[to || !category ? 0 : CATEGORIES.indexOf(category)]?.focus();
  };
  const searching = query.trim() !== '';
  const found = searching ? searchItems(query) : [];
  const shown = searching ? null : category;
  return (
    <CataloguePanel title={shown ?? 'Furnish'} onBack={shown ? () => go(null) : undefined}>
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
      {searching && found.length === 0 && <p className="hint">Nothing matches “{query}”</p>}
      {shown === 'Kitchen' && (
        <button
          type="button"
          className="button primary"
          onClick={() => useEditor.getState().setPanel('kitchen')}
        >
          <CookingPot size={16} /> Plan a kitchen
        </button>
      )}
      {/* A new list starts at its top. */}
      <div className="tiles" ref={tiles} key={shown ?? (searching ? 'search' : 'all')}>
        {searching
          ? CATEGORIES.map((c) => {
              const items = found.filter((i) => i.category === c);
              return (
                items.length > 0 && (
                  <Fragment key={c}>
                    <h3>{c}</h3>
                    {items.map((item) => (
                      <ItemTile key={item.id} item={item} />
                    ))}
                  </Fragment>
                )
              );
            })
          : category
            ? ITEMS.filter((i) => i.category === category).map((item) => (
                <ItemTile key={item.id} item={item} />
              ))
            : CATEGORIES.map((c) => <CategoryTile key={c} category={c} onClick={() => go(c)} />)}
      </div>
    </CataloguePanel>
  );
}

function CategoryTile({ category, onClick }: { category: Category; onClick: () => void }) {
  const image = useThumbnail(itemType(COVERS[category])!);
  return (
    <button type="button" className="tile category" onClick={onClick}>
      <span className="thumbnail">{image && <img src={image} alt="" />}</span>
      <span>{category}</span>
      <small>{ITEMS.filter((i) => i.category === category).length}</small>
    </button>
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
