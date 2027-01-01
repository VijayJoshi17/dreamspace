import { expect, test } from 'vitest';
import { emptyHome } from './home';
import { addRectangle, edit, emptyDesign } from './operations';
import { parseHome } from './parse';
import { moveTrace, rescaleTrace } from './trace';
import type { Trace } from './types';

const trace: Trace = {
  src: 'data:image/png;base64,AAAA',
  x: 0,
  y: 0,
  width: 10,
  height: 5,
  opacity: 0.5,
};
const design = { ...emptyDesign(), trace };

test('marking a known length resizes the picture around its first end', () => {
  const { trace: after } = rescaleTrace(design, { x: 2, y: 1 }, { x: 4, y: 1 }, 1);
  expect(after).toMatchObject({ x: 1, y: 0.5, width: 5, height: 2.5 });
  expect(rescaleTrace(design, { x: 2, y: 1 }, { x: 2, y: 1 }, 1)).toBe(design);
});

test('the picture stays while drawing, and is saved', () => {
  const drawn = addRectangle(moveTrace(design, { x: 1, y: 1 }), { x: 0, y: 0 }, { x: 4, y: 4 });
  expect(drawn.trace).toMatchObject({ x: 1, y: 1 });
  expect(edit(drawn, () => {})).toBe(drawn);
  const home = { ...emptyHome(), floors: [drawn] };
  expect(parseHome(JSON.stringify(home)).floors[0]!.trace).toEqual(drawn.trace);
});

test.each(['https://example.com/a.png', 'data:image/svg+xml;base64,AAAA', 'javascript:alert(1)'])(
  'pictures are never loaded from elsewhere: %s',
  (src) => {
    const home = { ...emptyHome(), floors: [{ ...design, trace: { ...trace, src } }] };
    expect(() => parseHome(JSON.stringify(home))).toThrow();
  },
);
