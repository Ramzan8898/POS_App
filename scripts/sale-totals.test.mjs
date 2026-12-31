import { test } from 'node:test';
import assert from 'node:assert/strict';
import { validateSaleTotals } from '../lib/sale-totals.mjs';

const products = [{ qty: 3, p: { retail_price: 12.35 } }];
test('calculates partial and full payments', () => {
  assert.deepEqual(validateSaleTotals(products, 10, 2, 1, 100, 0), { total: 37.05, due: 27.05 });
  assert.deepEqual(validateSaleTotals(products, 37.05, 1, 1, 0, 0), { total: 37.05, due: 0 });
});
test('rejects credit for walk-in and amounts above limit', () => {
  assert.throws(() => validateSaleTotals(products, 0, 1, 1, 0, 0), /Walk-in/);
  assert.throws(() => validateSaleTotals(products, 10, 2, 1, 50, 30), /credit limit/);
});
test('rejects invalid payments and empty totals', () => {
  for (const paid of [-1, NaN, Infinity, 38]) {
    assert.throws(() => validateSaleTotals(products, paid, 2, 1, 0, 0), /Invalid paid/);
  }
  assert.throws(() => validateSaleTotals([], 0, 2, 1, 0, 0), /positive/);
});
