import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { Rational } from "../src/science/rational.js";
import { RationalInterval } from "../src/science/interval.js";
import { convertTemperatureExact } from "../src/science/affine-units.js";

describe("Scientific Core v2 exact extensions", () => {
  it("performs exact interval addition and subtraction", () => {
    const a = new RationalInterval(Rational.parse("1.2"), Rational.parse("1.5"));
    const b = new RationalInterval(Rational.parse("2"), Rational.parse("3"));
    assert.equal(a.add(b).toString(), "[16/5, 9/2]");
    assert.equal(a.subtract(b).toString(), "[-9/5, -1/2]");
  });

  it("encloses all endpoint products including sign changes", () => {
    const a = new RationalInterval(Rational.parse("-2"), Rational.parse("3"));
    const b = new RationalInterval(Rational.parse("-4"), Rational.parse("5"));
    assert.equal(a.multiply(b).toString(), "[-12, 15]");
  });

  it("divides by intervals excluding zero", () => {
    const a = RationalInterval.point(Rational.parse("1"));
    const b = new RationalInterval(Rational.parse("2"), Rational.parse("4"));
    assert.equal(a.divide(b).toString(), "[1/4, 1/2]");
  });

  it("rejects division by an interval containing zero", () => {
    const a = RationalInterval.point(Rational.parse("1"));
    const b = new RationalInterval(Rational.parse("-1"), Rational.parse("2"));
    assert.throws(() => a.divide(b), /contains zero/);
  });

  it("converts Celsius, Fahrenheit and Kelvin exactly", () => {
    assert.equal(convertTemperatureExact(Rational.parse("0"), "degC", "K").toString(), "5463/20");
    assert.equal(convertTemperatureExact(Rational.parse("32"), "degF", "degC").toString(), "0");
    assert.equal(convertTemperatureExact(Rational.parse("100"), "degC", "degF").toString(), "212");
  });

  it("rejects unknown affine units", () => {
    assert.throws(() => convertTemperatureExact(Rational.parse("20"), "degC", "m"), /Unknown affine/);
  });
});
