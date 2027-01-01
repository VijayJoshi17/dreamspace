import { Line } from '@react-three/drei';

/** Marks the selection without covering its colours. */
export function Outline({ points }: { points: [number, number, number][] }) {
  return (
    <Line
      points={[...points, points[0]!]}
      color="#e8590c"
      lineWidth={2.5}
      depthTest={false}
      toneMapped={false}
      renderOrder={10}
      raycast={() => null}
    />
  );
}

/** The edges of a box, centred on `position`. */
export function BoxOutline({
  size: [w, h, d],
  position,
}: {
  size: [number, number, number];
  position: [number, number, number];
}) {
  const points: [number, number, number][] = [];
  for (const p of [-1, 1]) {
    for (const q of [-1, 1]) {
      points.push([-w / 2, (p * h) / 2, (q * d) / 2], [w / 2, (p * h) / 2, (q * d) / 2]);
      points.push([(p * w) / 2, -h / 2, (q * d) / 2], [(p * w) / 2, h / 2, (q * d) / 2]);
      points.push([(p * w) / 2, (q * h) / 2, -d / 2], [(p * w) / 2, (q * h) / 2, d / 2]);
    }
  }
  return (
    <Line
      segments
      points={points}
      position={position}
      color="#e8590c"
      lineWidth={2}
      depthTest={false}
      toneMapped={false}
      renderOrder={10}
      raycast={() => null}
    />
  );
}
