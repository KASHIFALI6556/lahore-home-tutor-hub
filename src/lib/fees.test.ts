import { test } from "node:test";
import assert from "node:assert/strict";
import { calculateFirstMonth } from "./fees.ts";

test("PKR 20,000 at 50% splits evenly in month one", () => {
  assert.deepEqual(calculateFirstMonth(20000, 50), {
    monthlyFee: 20000, commission: 10000, teacherFirstMonth: 10000, teacherFromMonthTwo: 20000,
  });
});
test("other fees and percentages", () => {
  assert.equal(calculateFirstMonth(15000, 50)?.commission, 7500);
  assert.equal(calculateFirstMonth(10000, 33)?.teacherFirstMonth, 6700);
  assert.equal(calculateFirstMonth(10001, 50)?.commission, 5001);
});
test("rejects invalid input", () => {
  assert.equal(calculateFirstMonth(0, 50), null);
  assert.equal(calculateFirstMonth(-5, 50), null);
  assert.equal(calculateFirstMonth(NaN, 50), null);
  assert.equal(calculateFirstMonth(1000, 101), null);
  assert.equal(calculateFirstMonth(1000, -1), null);
});
