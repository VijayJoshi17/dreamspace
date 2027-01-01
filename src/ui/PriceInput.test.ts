import { expect, test } from 'vitest';
import { readAmount } from './PriceInput';

test('amounts are read however they are written', () => {
  const cases: [string, number | null][] = [
    ['1299', 1299],
    ['12.5', 12.5],
    ['12,50', 12.5],
    ['1,299.00', 1299],
    ['1.299,90', 1299.9],
    ['1,299', 1299],
    ['€ 1 299', 1299],
    ['12,34,567.50', 1234567.5],
    ['0,999', 0.999],
    ['abc', null],
  ];
  for (const [text, amount] of cases) expect(readAmount(text), text).toBe(amount);
});
