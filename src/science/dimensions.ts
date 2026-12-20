/**
 * SI base-dimension vector order: length, mass, time, electric current,
 * thermodynamic temperature, amount of substance, luminous intensity.
 */
export type Dimension = readonly [number, number, number, number, number, number, number];

export const DIMENSIONLESS: Dimension = [0, 0, 0, 0, 0, 0, 0];
export const SI_BASE = {
  metre: [1, 0, 0, 0, 0, 0, 0],
  kilogram: [0, 1, 0, 0, 0, 0, 0],
  second: [0, 0, 1, 0, 0, 0, 0],
  ampere: [0, 0, 0, 1, 0, 0, 0],
  kelvin: [0, 0, 0, 0, 1, 0, 0],
  mole: [0, 0, 0, 0, 0, 1, 0],
  candela: [0, 0, 0, 0, 0, 0, 1],
} as const satisfies Record<string, Dimension>;

export function isDimension(value: unknown): value is Dimension {
  return Array.isArray(value) && value.length === 7 &&
    value.every((power) => Number.isSafeInteger(power));
}

export function sameDimension(a: Dimension, b: Dimension): boolean {
  return a.every((power, index) => power === b[index]);
}

export function multiplyDimensions(a: Dimension, b: Dimension): Dimension {
  return a.map((power, index) => power + b[index]!) as unknown as Dimension;
}

export function divideDimensions(a: Dimension, b: Dimension): Dimension {
  return a.map((power, index) => power - b[index]!) as unknown as Dimension;
}

export function powerDimension(a: Dimension, exponent: number): Dimension {
  if (!Number.isSafeInteger(exponent)) throw new RangeError("Dimension exponent must be a safe integer");
  return a.map((power) => power * exponent) as unknown as Dimension;
}
