import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { CovarianceMatrix } from "../src/science/covariance-matrix.js";
import { Dual } from "../src/science/dual.js";

describe("Scientific Core v3 covariance", () => {
  it("propagates a full covariance matrix as J Sigma J-transpose", () => {
    const sigma = new CovarianceMatrix([[4, 1], [1, 9]]);
    const out = sigma.propagate([[1, 2]]);
    assert.equal(out.size, 1);
    assert.ok(Math.abs(out.at(0, 0) - 44) < 1e-12);
  });
  it("accepts singular positive-semidefinite matrices", () => {
    assert.equal(new CovarianceMatrix([[1, 1], [1, 1]]).at(1, 1), 1);
  });
  it("rejects asymmetric and indefinite matrices", () => {
    assert.throws(() => new CovarianceMatrix([[1, 0.2], [0.1, 1]]), /symmetric/);
    assert.throws(() => new CovarianceMatrix([[1, 2], [2, 1]]), /positive semidefinite/);
  });
  it("rejects malformed, non-finite and out-of-range data", () => {
    assert.throws(() => new CovarianceMatrix([[1, 2]]), /square/);
    assert.throws(() => new CovarianceMatrix([[Number.NaN]]), /finite/);
    assert.throws(() => new CovarianceMatrix([[1]]).at(1, 0), /out of range/);
  });
});

describe("Scientific Core v3 forward automatic differentiation", () => {
  it("computes gradients through composed nonlinear operations", () => {
    const x = Dual.variable(2, 2, 0), y = Dual.variable(3, 2, 1);
    const z = x.mul(y).add(x.sin()).add(y.pow(2));
    assert.ok(Math.abs(z.value - (6 + Math.sin(2) + 9)) < 1e-12);
    assert.ok(Math.abs(z.gradient[0]! - (3 + Math.cos(2))) < 1e-12);
    assert.ok(Math.abs(z.gradient[1]! - 8) < 1e-12);
  });
  it("returns a finite zero gradient for the square root of a constant zero", () => {
    const result = Dual.constant(0, 2).sqrt();
    assert.equal(result.value, 0);
    assert.deepEqual(result.gradient, [0, 0]);
  });
  it("checks dimensions and mathematical domains", () => {
    assert.throws(() => Dual.variable(1, 1, 2), /index/);
    assert.throws(() => Dual.constant(1, 1).add(Dual.constant(1, 2)), /dimensions/);
    assert.throws(() => Dual.constant(0, 1).log(), /positive/);
    assert.throws(() => Dual.variable(0, 1, 0).sqrt(), /undefined/);
    assert.throws(() => Dual.constant(1, 1).div(Dual.constant(0, 1)), /zero/);
  });
});
