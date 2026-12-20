import { Rational } from "./rational.js";

export interface AffineUnitDefinition {
  readonly symbol: string;
  /** Coherent SI value = input × scale + offset. */
  readonly scale: Rational;
  readonly offset: Rational;
}

const temperature = [0, 0, 0, 0, 1, 0, 0] as const;
const units: ReadonlyMap<string, AffineUnitDefinition> = new Map([
  ["K", { symbol: "K", scale: Rational.parse("1"), offset: Rational.parse("0") }],
  ["degC", { symbol: "degC", scale: Rational.parse("1"), offset: Rational.parse("273.15") }],
  ["degF", { symbol: "degF", scale: Rational.parse("5/9"), offset: Rational.parse("45967/180") }],
]);

export function convertTemperatureExact(value: Rational, from: string, to: string): Rational {
  const source = units.get(from);
  const target = units.get(to);
  if (!source || !target) throw new RangeError("Unknown affine temperature unit");
  if (temperature.length !== 7) throw new Error("Invalid temperature dimension definition");
  const kelvin = value.multiply(source.scale).add(source.offset);
  return kelvin.subtract(target.offset).divide(target.scale);
}
