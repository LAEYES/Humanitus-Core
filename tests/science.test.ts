import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { divideDimensions, multiplyDimensions, sameDimension } from "../src/science/dimensions.js";
import { convert } from "../src/science/units.js";
import { add, divide, multiply, quantity } from "../src/science/quantity.js";

describe("Humanitus Scientific Core v1", () => {
  it("converts compatible SI units exactly within floating-point arithmetic", () => {
    assert.equal(convert(1, "km", "m"), 1000);
    assert.equal(convert(60, "min", "s"), 3600);
    assert.throws(() => convert(1, "kg", "m"), /Incompatible units/);
  });

  it("supports seven-axis dimensional algebra", () => {
    const force = [1, 1, -2, 0, 0, 0, 0] as const;
    const length = [1, 0, 0, 0, 0, 0, 0] as const;
    const energy = [2, 1, -2, 0, 0, 0, 0] as const;
    assert.ok(sameDimension(multiplyDimensions(force, length), energy));
    assert.ok(sameDimension(divideDimensions(energy, length), force));
  });

  it("rejects addition across incompatible dimensions", () => {
    assert.throws(() => add(quantity(1, "m"), quantity(1, "s")), /Dimension mismatch/);
  });

  it("propagates independent standard uncertainties through arithmetic", () => {
    const distance = quantity(10, "m", 0.1);
    const time = quantity(2, "s", 0.02);
    const speed = divide(distance, time);
    assert.equal(speed.value, 5);
    assert.ok(Math.abs(speed.uncertainty - Math.hypot(0.05, 0.05)) < 1e-12);
    const area = multiply(quantity(2, "m", 0.1), quantity(3, "m", 0.2));
    assert.equal(area.value, 6);
    assert.ok(Math.abs(area.uncertainty - Math.hypot(0.3, 0.4)) < 1e-12);
  });

  it("validates uncertainty and division by zero", () => {
    assert.throws(() => quantity(1, "m", -1), /non-negative/);
    assert.throws(() => divide(quantity(1, "m"), quantity(0, "s")), /Division by zero/);
  });
});
