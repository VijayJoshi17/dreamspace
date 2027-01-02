import { useDeferredValue, useMemo, type PointerEvent } from 'react';
import {
  dayOf,
  DEFAULT_SITE,
  formatHour,
  PLACES,
  roomSun,
  sunAt,
  type RoomSun,
} from '../model/sun';
import type { Site } from '../model/types';
import { useDesign } from '../store/design';
import { useEditor } from '../store/editor';
import { NumberField } from './NumberField';

const MONTHS = Array.from({ length: 12 }, (_, i) =>
  new Date(2000, i, 1).toLocaleDateString('en', { month: 'long' }),
);

/** North, the place and the month, and when the sun shines into each room. */
export function SunPanel() {
  const home = useDeferredValue(useDesign((s) => s.home));
  const design = useDeferredValue(useDesign((s) => s.design));
  const live = useDesign((s) => s.home.site ?? DEFAULT_SITE);
  const applyHome = useDesign((s) => s.applyHome);
  const { hour, setHour, month, setMonth } = useEditor();
  const site = home.site ?? DEFAULT_SITE;
  const change = (values: Partial<Site>) =>
    applyHome((h) => ({ ...h, site: { ...DEFAULT_SITE, ...h.site, ...values } }));

  const rooms = useMemo(
    // While switching floors, both have to be of the same moment.
    () => (home.floors.includes(design) ? roomSun(home, design, site, month) : []),
    [home, design, site, month],
  );
  const day = dayOf(site, month);

  return (
    <div className="power sunlight">
      <div className="site">
        <Compass site={live} />
        <div>
          <NumberField
            label="North"
            value={live.north}
            max={360}
            unit="°"
            step={5}
            onChange={(north) => change({ north: north % 360 })}
          />
          <p className="hint">Drag the compass to match a map of your home</p>
        </div>
      </div>
      <div className="field">
        <label htmlFor="sun-place">Near</label>
        <select
          id="sun-place"
          value={live.place ?? ''}
          onChange={(e) => {
            const place = e.target.value;
            change({ place, latitude: PLACES[place]! });
          }}
        >
          {!live.place && <option value="">Choose a city</option>}
          {Object.keys(PLACES).map((p) => (
            <option key={p}>{p}</option>
          ))}
        </select>
      </div>
      <NumberField
        label="Latitude"
        value={live.latitude}
        min={-66}
        max={66}
        unit="°"
        onChange={(latitude) => change({ latitude, place: undefined })}
      />
      <div className="field">
        <label htmlFor="sun-month">Month</label>
        <select id="sun-month" value={month} onChange={(e) => setMonth(Number(e.target.value))}>
          {MONTHS.map((m, i) => (
            <option key={m} value={i}>
              {m}
            </option>
          ))}
        </select>
      </div>
      <label className="sun-time">
        <span>Time</span>
        <output>{formatHour(hour)}</output>
        <input
          type="range"
          min={0}
          max={24}
          step={0.25}
          value={hour}
          aria-label="Time of the sun"
          aria-valuetext={formatHour(hour)}
          onChange={(e) => setHour(Number(e.target.value))}
        />
      </label>
      <h3>Direct sun in each room</h3>
      {rooms.length === 0 ? (
        <p className="hint">Draw a room with a window first</p>
      ) : (
        <ul className="rooms">
          {rooms.map((r) => (
            <RoomRow key={r.room} sun={r} day={day} hour={hour} />
          ))}
        </ul>
      )}
      <p className="hint small">
        On a clear day around the 21st, without trees and buildings nearby. By sun time: at 12:00
        the sun is highest, which can be an hour or two later on your clock.
      </p>
    </div>
  );
}

const duration = (hours: number) => {
  const minutes = Math.round(hours * 6) * 10;
  const [h, m] = [Math.floor(minutes / 60), minutes % 60];
  return [h > 0 && `${h} h`, m > 0 && `${m} min`].filter(Boolean).join(' ');
};

function RoomRow({ sun, day, hour }: { sun: RoomSun; day: [number, number] | null; hour: number }) {
  const { select } = useEditor.getState();
  const [from, to] = day ?? [0, 24];
  const at = (h: number) => `${((h - from) / (to - from)) * 100}%`;
  const times = sun.spans.map(([a, b]) => `${formatHour(a)}–${formatHour(b)}`).join(', ');
  return (
    <li>
      <header>
        <button
          type="button"
          className="name"
          onClick={() => select({ kind: 'room', id: sun.room })}
        >
          {sun.name}
        </button>
        <span>{sun.hours > 0 ? duration(sun.hours) : sun.windows ? 'None' : 'No windows'}</span>
      </header>
      {sun.windows && (
        <div className="sun-bar" aria-hidden="true">
          {sun.spans.map(([a, b]) => (
            <i key={a} style={{ left: at(a), width: `${((b - a) / (to - from)) * 100}%` }} />
          ))}
          {hour > from && hour < to && <b style={{ left: at(hour) }} />}
        </div>
      )}
      {times && <small>{times}</small>}
    </li>
  );
}

/** Shows north, and the sun on its way at the chosen time. */
function Compass({ site }: { site: Site }) {
  const { hour, month } = useEditor();
  const previewHome = useDesign((s) => s.previewHome);
  const sun = sunAt(site, month, hour);

  const turn = (e: PointerEvent<SVGSVGElement>) => {
    const box = e.currentTarget.getBoundingClientRect();
    const x = e.clientX - box.x - box.width / 2;
    const y = e.clientY - box.y - box.height / 2;
    const step = e.shiftKey ? 1 : 5;
    const angle = Math.round((Math.atan2(x, -y) * 180) / Math.PI / step) * step;
    const north = (angle + 360) % 360;
    previewHome((h) => ({ ...h, site: { ...DEFAULT_SITE, ...h.site, north } }));
  };
  return (
    <svg
      className="compass"
      viewBox="-50 -50 100 100"
      aria-hidden="true"
      onPointerDown={(e) => {
        e.currentTarget.setPointerCapture(e.pointerId);
        turn(e);
      }}
      onPointerMove={(e) => {
        if (e.currentTarget.hasPointerCapture(e.pointerId)) turn(e);
      }}
      onPointerUp={() => useDesign.getState().commit()}
      onPointerCancel={() => useDesign.getState().cancel()}
    >
      <circle r={46} className="dial" />
      <g transform={`rotate(${site.north})`}>
        <path className="needle" d="M0 -30L8 0H-8Z" />
        <path className="tail" d="M0 30L8 0H-8Z" />
        <text y={-38} transform={`rotate(${-site.north} 0 -38)`}>
          N
        </text>
      </g>
      {sun.height > 0 && <circle className="sun" cx={sun.x * 40} cy={sun.y * 40} r={5} />}
    </svg>
  );
}
