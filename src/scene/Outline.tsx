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
