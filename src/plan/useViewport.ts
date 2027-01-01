import { useCallback, useEffect, useLayoutEffect, useRef, useState, type RefObject } from 'react';
import { bounds, clamp } from '../model/geometry';
import type { Point } from '../model/types';

interface Viewport {
  /** Plan position at the centre of the view. */
  x: number;
  y: number;
  /** Pixels per metre. */
  scale: number;
}

const MIN_SCALE = 8;
const MAX_SCALE = 400;

export function useViewport(ref: RefObject<SVGSVGElement | null>) {
  const [size, setSize] = useState({ width: 0, height: 0 });
  const [viewport, setViewport] = useState<Viewport>({ x: 4, y: 3, scale: 60 });
  const latest = useRef({ size, viewport });
  latest.current = { size, viewport };

  useLayoutEffect(() => {
    const element = ref.current!;
    const measure = () => {
      const { width, height } = element.getBoundingClientRect();
      setSize({ width, height });
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(element);
    return () => observer.disconnect();
  }, [ref]);

  /** Converts a position in the browser window to plan metres. */
  const toPlan = useCallback(
    (clientX: number, clientY: number): Point => {
      const box = ref.current!.getBoundingClientRect();
      const { viewport: v } = latest.current;
      return {
        x: v.x + (clientX - box.left - box.width / 2) / v.scale,
        y: v.y + (clientY - box.top - box.height / 2) / v.scale,
      };
    },
    [ref],
  );

  /** Zooms while keeping the plan position under the pointer in place. */
  const zoomAt = useCallback(
    (clientX: number, clientY: number, factor: number) => {
      const p = toPlan(clientX, clientY);
      setViewport((v) => {
        const scale = clamp(v.scale * factor, MIN_SCALE, MAX_SCALE);
        const k = v.scale / scale;
        return { scale, x: p.x + (v.x - p.x) * k, y: p.y + (v.y - p.y) * k };
      });
    },
    [toPlan],
  );

  const zoomBy = useCallback((factor: number) => {
    setViewport((v) => ({ ...v, scale: clamp(v.scale * factor, MIN_SCALE, MAX_SCALE) }));
  }, []);

  const panBy = useCallback((dx: number, dy: number) => {
    setViewport((v) => ({ ...v, x: v.x - dx / v.scale, y: v.y - dy / v.scale }));
  }, []);

  const fit = useCallback((points: Point[]) => {
    const box = bounds(points);
    const { width, height } = latest.current.size;
    if (!box || width === 0 || height === 0) return;
    const padding = 1.5;
    const scale = Math.min(
      width / (box.maxX - box.minX + padding * 2),
      height / (box.maxY - box.minY + padding * 2),
    );
    setViewport({
      x: (box.minX + box.maxX) / 2,
      y: (box.minY + box.maxY) / 2,
      scale: clamp(scale, MIN_SCALE, 120),
    });
  }, []);

  useEffect(() => {
    const element = ref.current!;
    // React attaches wheel listeners passively, which would scroll the page.
    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      const delta = e.deltaMode === 1 ? e.deltaY * 16 : e.deltaY;
      zoomAt(e.clientX, e.clientY, Math.exp(-clamp(delta, -100, 100) * 0.0022));
    };
    element.addEventListener('wheel', onWheel, { passive: false });
    return () => element.removeEventListener('wheel', onWheel);
  }, [ref, zoomAt]);

  const toScreen = (p: Point): Point => ({
    x: size.width / 2 + (p.x - viewport.x) * viewport.scale,
    y: size.height / 2 + (p.y - viewport.y) * viewport.scale,
  });

  return { size, viewport, toPlan, toScreen, zoomAt, zoomBy, panBy, fit };
}
