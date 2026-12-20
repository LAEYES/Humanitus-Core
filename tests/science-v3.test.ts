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
  it("accepts valid matrices with extreme diagonal scale disparity", () => {
    const sigma = new CovarianceMatrix([[1e-20, 1e-10], [1e-10, 1]]);
    assert.equal(sigma.size, 2);
    assert.equal(new CovarianceMatrix([[1e-150, 0], [0, 1e150]]).size, 2);
  });
  it("rejects negative variances even when another diagonal dominates the matrix scale", () => {
    assert.throws(
      () => new CovarianceMatrix([[1e308, 0], [0, -1]]),
      /diagonal must be non-negative/,
    );
  });
  it("rejects tolerances outside the supported relative range", () => {
    assert.throws(() => new CovarianceMatrix([[1]], 1), /tolerance/);
    assert.throws(() => new CovarianceMatrix([[1]], Number.MAX_VALUE), /tolerance/);
  });
  it("returns an exactly symmetric covariance after multi-output propagation", () => {
    const sigma = new CovarianceMatrix([[2, 0.3, -0.2], [0.3, 5, 0.7], [-0.2, 0.7, 3]]);
    const out = sigma.propagate([[1e8, -3, 0.125], [-0.75, 2e-8, 4], [2, -5, 1e-8]]);
    assert.equal(out.at(0, 1), out.at(1, 0));
    assert.equal(out.at(0, 2), out.at(2, 0));
    assert.equal(out.at(1, 2), out.at(2, 1));
  });
  it("avoids intermediate overflow for a cancelling high-magnitude Jacobian", () => {
    const sigma = new CovarianceMatrix([[1e308, 1e308], [1e308, 1e308]]);
    const out = sigma.propagate([[1e100, -1e100]]);
    assert.equal(out.at(0, 0), 0);
  });
  it("restores large Jacobian row scales without overflowing their intermediate product", () => {
    const sigma = new CovarianceMatrix([[1e-200]]);
    const out = sigma.propagate([[1e200]]);
    assert.equal(out.at(0, 0), 1e200);
  });
  it("rounds a propagated negative variance to zero only within a floating-point error bound", () => {
    const sigma = new CovarianceMatrix([
      [0.4208334383266875, 0.4936928756958374],
      [0.4936928756958374, 0.5791665616733124],
    ]);
    const out = sigma.propagate([[-0.7610299348076347, 0.6487167627915033]]);
    assert.equal(out.at(0, 0), 0);
  });
  it("rejects propagation overflow instead of returning non-finite covariance", () => {
    const sigma = new CovarianceMatrix([[1e308]]);
    assert.throws(() => sigma.propagate([[1e100]]), /overflow/);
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
  it("rejects nonzero covariance paired with zero variance", () => {
    assert.throws(() => new CovarianceMatrix([[0, 1e-100], [1e-100, 1]]), /positive semidefinite/);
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
  it("computes a finite cancelling product-rule derivative without intermediate overflow", () => {
    const left = new Dual(1e100, [1e308]);
    const right = new Dual(1e100, [-1e308]);
    const result = left.mul(right);
    assert.equal(result.value, 1e200);
    assert.equal(result.gradient[0], 0);
  });
  it("preserves a representable product-rule derivative when one product underflows", () => {
    const left = new Dual(1e-200, [1e-200]);
    const right = new Dual(1e-200, [1e200]);
    const result = left.mul(right);
    assert.equal(result.value, 0);
    assert.equal(result.gradient[0], 1);
  });
  it("avoids squaring the divisor in the quotient derivative", () => {
    const x = new Dual(1e308, [1]);
    const y = new Dual(1e200, [0]);
    const quotient = x.div(y);
    assert.equal(quotient.value, 1e108);
    assert.equal(quotient.gradient[0], 1e-200);
  });
  it("keeps a representable quotient derivative when the unscaled product would overflow", () => {
    const x = new Dual(1e300, [0]);
    const y = new Dual(1e100, [1e200]);
    const result = x.div(y);
    assert.equal(result.value, 1e200);
    assert.equal(result.gradient[0], -1e300);
  });
  it("preserves exact cancellation when both quotient derivative terms overflow separately", () => {
    const x = new Dual(1e-308, [1e308]);
    const y = new Dual(1e-308, [1e308]);
    const result = x.div(y);
    assert.equal(result.value, 1);
    assert.equal(result.gradient[0], 0);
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

describe("AUD-009 Dual.pow numerical edge cases", () => {
  it("preserves a representable gradient when the power derivative overflows before scaling", () => {
    const base = new Dual(Number.MIN_VALUE, [1e-300]);
    const result = base.pow(0.01);
    const expected = Math.exp(
      Math.log(0.01) + (0.01 - 1) * Math.log(Number.MIN_VALUE) + Math.log(1e-300),
    );
    assert.ok(Number.isFinite(result.value));
    assert.ok(Number.isFinite(expected));
    assert.ok(Number.isFinite(result.gradient[0]!));
    assert.ok(result.gradient[0]! > 0);
    assert.ok(Math.abs(result.gradient[0]! - expected) <= expected * 1e-12);
  });

  it("keeps zero gradients exactly zero for a finite power", () => {
    const result = Dual.constant(0, 1).pow(2);
    assert.equal(result.value, 0);
    assert.equal(result.gradient[0], 0);
  });

  it("rejects the non-differentiable zero-base fractional power domain", () => {
    assert.throws(() => Dual.variable(0, 1, 0).pow(0.5), /differentiable domain/);
  });
});

describe("AUD-011 Dual operation invariants", () => {
  it("does not expose mutable gradient storage", () => {
    const source = [1, 2];
    const value = new Dual(3, source);
    source[0] = 99;
    assert.deepEqual(value.gradient, [1, 2]);
    assert.throws(() => {
      (value.gradient as number[])[0] = 7;
    }, TypeError);
    assert.deepEqual(value.gradient, [1, 2]);
  });

  it("preserves gradient dimension across every unary operation", () => {
    const input = new Dual(2, [1, -3, 0.5]);
    const results = [
      input.sin(), input.cos(), input.exp(), input.log(), input.sqrt(), input.pow(3),
    ];
    for (const result of results) assert.equal(result.gradient.length, 3);
  });

  it("rejects non-finite scalar and gradient outputs consistently", () => {
    const huge = new Dual(Number.MAX_VALUE, [Number.MAX_VALUE]);
    assert.throws(() => huge.add(huge), /finite/);
    assert.throws(() => huge.mul(huge), /finite/);
    assert.throws(() => huge.exp(), /finite/);
  });

  it("keeps constant-operation gradients exactly zero", () => {
    const input = Dual.constant(2, 4);
    for (const result of [
      input.sin(), input.cos(), input.exp(), input.log(), input.sqrt(), input.pow(3),
    ]) assert.ok(result.gradient.every((value) => value === 0));
  });
});

describe("AUD-012 covariance validation and propagation contracts", () => {
  it("defensively copies covariance input and returned arrays", () => {
    const source = [[2, 0.5], [0.5, 3]];
    const covariance = new CovarianceMatrix(source);
    source[0]![0] = 999;
    const exported = covariance.toArray();
    exported[0]![0] = 777;
    assert.equal(covariance.at(0, 0), 2);
    assert.equal(covariance.at(0, 1), 0.5);
  });

  it("rejects ragged, empty and non-finite Jacobians", () => {
    const covariance = new CovarianceMatrix([[1, 0], [0, 1]]);
    assert.throws(() => covariance.propagate([]), /Jacobian/);
    assert.throws(() => covariance.propagate([[1], [1, 2]]), /Jacobian/);
    assert.throws(() => covariance.propagate([[1, Number.POSITIVE_INFINITY]]), /finite/);
  });

  it("returns an exact zero covariance for zero Jacobian rows", () => {
    const covariance = new CovarianceMatrix([[2, 0.25], [0.25, 4]]);
    const result = covariance.propagate([[0, 0], [1, -2]]);
    assert.equal(result.at(0, 0), 0);
    assert.equal(result.at(0, 1), 0);
    assert.equal(result.at(1, 0), 0);
  });

  it("rejects a materially indefinite matrix despite a small symmetry tolerance", () => {
    assert.throws(
      () => new CovarianceMatrix([[1, 1.000001], [1.000001, 1]], 1e-12),
      /positive semidefinite/,
    );
  });
});
