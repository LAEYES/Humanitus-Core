import { Rational } from "./rational.js";

export interface AffineUnitDefinition {
  readonly symbol: string;
  /** Coherent SI value = input × scale + offset. */
  readonly scale: Rational;
  readonly offset: Rational;
}

const units: ReadonlyMap<string, AffineUnitDefinition> = new Map([
  ["K", { symbol: "K", scale: new Rational(1n), offset: new Rational(0n) }],
  ["degC", { symbol: "degC", scale: new Rational(1n), offset: Rational.parse("273.15") }],
  ["degF", { symbol: "degF", scale: new Rational(5n, 9n), offset: new Rational(45967n, 180n) }],
]);

export function convertTemperatureExact(value: Rational, from: string, to: string): Rational {
  const source = units.get(from);
  const target = units.get(to);
  if (!source || !target) throw new RangeError("Unknown affine temperature unit");
  const kelvin = value.multiply(source.scale).add(source.offset);
  return kelvin.subtract(target.offset).divide(target.scale);
}
