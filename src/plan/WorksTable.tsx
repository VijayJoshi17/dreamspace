import { tasks, type Works } from '../catalog/renovation';
import { formatArea, formatLength, type Units } from '../model/units';
import { DOWN, NEW } from './RenovationSheet';

/** What the colours in a drawing of the building work mean. */
export function WorksLegend() {
  return (
    <span className="works-legend">
      <i style={{ background: DOWN }} /> Comes down
      <i style={{ background: NEW }} /> New
      <i style={{ background: '#77848b' }} /> Stays
    </span>
  );
}

/** Everything a builder has to do, with quantities. */
export function WorksTable({ works, units }: { works: Works[]; units: Units }) {
  return (
    <table className="works">
      <thead>
        <tr>
          <th>Work</th>
          <th className="number">Quantity</th>
          <th className="number">Wall area</th>
        </tr>
      </thead>
      <tbody>
        {tasks(works).map(({ text, length, area, count }) => (
          <tr key={text}>
            <td>{text}</td>
            <td className="number">{length === undefined ? count : formatLength(length, units)}</td>
            <td className="number">{area === undefined ? '' : formatArea(area, units)}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}
