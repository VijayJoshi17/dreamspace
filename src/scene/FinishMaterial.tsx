import type { Finish } from '../model/types';

/** The surface of something, as chosen from the material library. */
export function FinishMaterial({ finish, attach }: { finish: Finish; attach?: string }) {
  return (
    <meshStandardMaterial attach={attach} color={finish.color ?? '#c3a27c'} roughness={0.85} />
  );
}
