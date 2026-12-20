import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { CovarianceMatrix } from "../src/science/covariance-matrix.js";
import { Dual } from "../src/science/dual.js";
import { propagateDual } from "../src/science/propagate-dual.js";

describe("Scientific Core v4 AD/covariance integration", () => {
  it("propagates correlated input uncertainty through a nonlinear output", () => {
    // f(x,y) = x*y + sin(x), at (2,3)
    const x = Dual.variable(2, 2, 0);
    const y = Dual.variable(3, 2, 1);
    const output = x.mul(y).add(x.sin());
    const sigma = new CovarianceMatrix([[0.04, 0.01], [0.01, 0.09]]);
    const result = propagateDual([output], sigma);

    const dx = 3 + Math.cos(2);
    const dy = 2;
    const expected = dx * dx * 0.04 + 2 * dx * dy * 0.01 + dy * dy * 0.09;
    assert.equal(result.values.length, 1);
    assert.ok(Math.abs(result.jacobian[0]![0]! - dx) < 1e-12);
    assert.ok(Math.abs(result.jacobian[0]![1]! - dy) < 1e-12);
    assert.ok(Math.abs(result.covariance.at(0, 0) - expected) < 1e-12);
  });

  it("supports multiple outputs and preserves output covariance", () => {
    const x = Dual.variable(2, 2, 0);
    const y = Dual.variable(3, 2, 1);
    const result = propagateDual(
      [x.add(y), x.mul(y)],
      new CovarianceMatrix([[1, 0.5], [0.5, 4]]),
    );
    assert.deepEqual(result.values, [5, 6]);
    assert.deepEqual(result.jacobian, [[1, 1], [3, 2]]);
    assert.ok(Math.abs(result.covariance.at(0, 1) - 7) < 1e-12);
    assert.ok(Math.abs(result.covariance.at(1, 1) - 37) < 1e-12);
  });

  it("rejects empty outputs and gradient/covariance dimension mismatches", () => {
    const sigma = new CovarianceMatrix([[1, 0], [0, 1]]);
    assert.throws(() => propagateDual([], sigma), /At least one/);
    assert.throws(() => propagateDual([Dual.constant(1, 1)], sigma), /dimension/);
  });

  it("rejects non-finite results produced by derivative propagation", () => {
    const huge = Dual.variable(1e308, 1, 0).mul(Dual.constant(1e308, 1));
    assert.throws(
      () => propagateDual([huge], new CovarianceMatrix([[1]])),
      /finite/,
    );
  });
});
