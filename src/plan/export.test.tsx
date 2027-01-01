import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, test } from 'vitest';
import { lighten } from '../catalog/materials';
import { TEMPLATES } from '../catalog/templates';
import { emptyDesign, setNote } from '../model/operations';
import { markPanorama } from '../scene/capture';
import { PlanSheet } from './PlanSheet';
import { printScale } from './exportPlan';

describe('plan drawings', () => {
  const [floor] = TEMPLATES[1]!.build().floors;

  test('stand on their own', () => {
    const noted = setNote(floor!, {
      id: 'n',
      kind: 'label',
      x: 1,
      y: 1,
      text: 'A <b> & c',
      size: 0.2,
    });
    const svg = renderToStaticMarkup(
      <PlanSheet design={noted} units="metric" width="100" height="100" />,
    );
    expect(svg).toContain('xmlns="http://www.w3.org/2000/svg"');
    expect(svg).toContain('Living room');
    expect(svg).toContain('A &lt;b&gt; &amp; c');
    // Nothing that only works inside the app.
    expect(svg).not.toMatch(/var\(|color-mix|NaN|undefined/);
  });

  test('an empty floor has no drawing', () => {
    const svg = <PlanSheet design={emptyDesign()} units="metric" width="1" height="1" />;
    expect(renderToStaticMarkup(svg)).toBe('');
  });

  test('scales are usual ones that fit the page', () => {
    expect(printScale(10, 8)).toBe(50);
    expect(printScale(14, 8)).toBe(75);
    expect(printScale(27.3, 5)).toBe(100);
    expect(printScale(400, 50)).toBe(1500);
  });
});

test('colours are mixed with white', () => {
  expect(lighten('#000000', 0.2)).toBe('#cccccc');
  expect(lighten('#c8410b', 1)).toBe('#c8410b');
});

test('panoramas are marked as such', async () => {
  const marked = await markPanorama(new Blob([new Uint8Array([0xff, 0xd8, 0xff, 0xe0])]));
  const bytes = new Uint8Array(await marked.arrayBuffer());
  expect([...bytes.slice(0, 4)]).toEqual([0xff, 0xd8, 0xff, 0xe1]);
  const end = 4 + bytes[4]! * 256 + bytes[5]!;
  expect([...bytes.slice(end)]).toEqual([0xff, 0xe0]);
  expect(new TextDecoder().decode(bytes)).toContain('equirectangular');
});
