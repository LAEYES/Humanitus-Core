import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { Dual } from "../src/science/dual.js";

describe("AUD-013 derivative recovery after intermediate underflow", () => {
  it("preserves an exponential derivative when exp(value) underflows but the product is representable", () => {
    const input = new Dual(-746, [1e308]);
    const result = input.exp();
    const expected = Math.exp(-746 + Math.log(1e308));
    assert.equal(result.value, 0);
    assert.ok(result.gradient[0]! > 0);
    assert.ok(Math.abs(result.gradient[0]! - expected) <= expected * 1e-12);
  });

  it("preserves a power derivative when the power term underflows before gradient scaling", () => {
    const input = new Dual(1e-200, [1e308]);
    const result = input.pow(3);
    const expected = 3 * Math.exp(2 * Math.log(1e-200) + Math.log(1e308));
    assert.equal(result.value, 0);
    assert.ok(result.gradient[0]! > 0);
    assert.ok(Math.abs(result.gradient[0]! - expected) <= expected * 1e-12);
  });

  it("keeps exact zero derivatives for zero input gradients after underflow", () => {
    const input = new Dual(-746, [0]);
    assert.deepEqual(input.exp().gradient, [0]);
    assert.deepEqual(new Dual(1e-200, [0]).pow(3).gradient, [0]);
  });
});
