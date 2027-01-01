import { newId } from './operations';
import type { Home } from './types';

const NUMBER = / – version (\d+)$/;

/** What homes that are versions of each other have in common. */
export const familyOf = (home: Home) => home.family ?? home.id;

/** A copy to try something else in, next to the home it starts from. */
export function newVersion(home: Home, others: Home[]): Home {
  const family = familyOf(home);
  const numbers = [home, ...others.filter((h) => familyOf(h) === family)].map((h) =>
    Number(NUMBER.exec(h.name)?.[1] ?? 1),
  );
  const ending = ` – version ${Math.max(...numbers) + 1}`;
  const name = home.name.replace(NUMBER, '').slice(0, 120 - ending.length) + ending;
  return { ...home, id: newId(), family, name };
}
