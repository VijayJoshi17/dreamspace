import { add, distance, leftOf, scale, sub, unit } from '../model/geometry';
import type { Note, Point } from '../model/types';
import { formatLength, type Units } from '../model/units';
import { Dimension, ends } from './Dimension';

interface Props {
  note: Note;
  selected: boolean;
  zoom: number;
  units: Units;
  toScreen: (p: Point) => Point;
}

/** A dimension or a text that someone put on the plan. */
export function PlanNote({ note, selected, zoom, units, toScreen }: Props) {
  const props = {
    'data-kind': 'note',
    'data-id': note.id,
    className: `plan-note ${selected ? 'selected' : ''}`,
  };
  if (note.kind === 'label') {
    const { x, y } = toScreen(note);
    const fontSize = Math.max(8, note.size * zoom);
    return (
      <g {...props}>
        <text className="plan-text" x={x} y={y} fontSize={fontSize}>
          {note.text}
        </text>
      </g>
    );
  }
  const [from, to] = [toScreen(note.a), toScreen(note.b)];
  const tick = scale(leftOf(unit(sub(to, from))), 6);
  return (
    <g {...props}>
      <line className="grip" {...ends(from, to)} />
      <line {...ends(from, to)} />
      {[from, to].map((p, i) => (
        <line key={i} {...ends(add(p, tick), sub(p, tick))} />
      ))}
      <Dimension
        from={from}
        to={to}
        offset={0}
        text={formatLength(distance(note.a, note.b), units)}
        quiet={!selected}
      />
    </g>
  );
}
