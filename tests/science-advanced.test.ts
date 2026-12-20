import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { divideDimensions, multiplyDimensions, sameDimension } from "../src/science/dimensions.js";
import { convert } from "../src/science/units.js";
import { add, divide, multiply, quantity } from "../src/science/quantity.js";
import { Rational } from "../src/science/rational.js";

describe("Humanitus Scientific Core v1", () => {
  it("converts compatible SI units", () => {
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

  it("propagates covariance for correlated inputs", () => {
    const a = quantity(10, "m", 1);
    const b = quantity(4, "m", 2);
    assert.ok(Math.abs(add(a, b, 1).uncertainty - Math.sqrt(7)) < 1e-12);
    assert.ok(Math.abs(subtractForTest(a, b).uncertainty - Math.sqrt(5)) < 1e-12);
    assert.throws(() => add(a, b, 3), /Cauchy-Schwarz/);
  });

  it("supports exact rational arithmetic without floating-point rounding", () => {
    const oneTenth = Rational.parse("0.1");
    const twoTenths = Rational.parse("2e-1");
    assert.equal(oneTenth.add(twoTenths).toString(), "3/10");
    assert.equal(Rational.parse("1").divide(Rational.parse("3")).toString(), "1/3");
    assert.equal(Rational.parse("1.25").multiply(Rational.parse("8")).toString(), "10");
  });

  it("validates uncertainty and division by zero", () => {
    assert.throws(() => quantity(1, "m", -1), /non-negative/);
    assert.throws(() => divide(quantity(1, "m"), quantity(0, "s")), /Division by zero/);
  });
});

function subtractForTest(a: ReturnType<typeof quantity>, b: ReturnType<typeof quantity>) {
  // Difference variance: 1²·1² + (-1)²·2² - 2·1·(-1)·1 = 7.
  return add(a, b, -1);
}
