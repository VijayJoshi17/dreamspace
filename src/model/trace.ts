import { add, distance, scale, sub } from './geometry';
import type { Design, Point } from './types';

/** Resizes the picture so that a line marked on it has its real length. */
export function rescaleTrace(design: Design, from: Point, to: Point, length: number): Design {
  const { trace } = design;
  const marked = distance(from, to);
  if (!trace || marked < 1e-6) return design;
  const k = length / marked;
  // The first end stays where it is.
  const corner = add(from, scale(sub(trace, from), k));
  return {
    ...design,
    trace: { ...trace, ...corner, width: trace.width * k, height: trace.height * k },
  };
}

export const moveTrace = (design: Design, delta: Point): Design =>
  design.trace ? { ...design, trace: { ...design.trace, ...add(design.trace, delta) } } : design;
