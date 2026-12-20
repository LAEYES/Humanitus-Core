import type { Dimension } from "./dimensions.js";
import { sameDimension } from "./dimensions.js";

export interface UnitDefinition {
  readonly symbol: string;
  readonly dimension: Dimension;
  /** Multiplicative factor to the coherent SI unit. */
  readonly factor: number;
}

const definitions: readonly UnitDefinition[] = [
  { symbol: "1", dimension: [0, 0, 0, 0, 0, 0, 0], factor: 1 },
  { symbol: "m", dimension: [1, 0, 0, 0, 0, 0, 0], factor: 1 },
  { symbol: "km", dimension: [1, 0, 0, 0, 0, 0, 0], factor: 1e3 },
  { symbol: "cm", dimension: [1, 0, 0, 0, 0, 0, 0], factor: 1e-2 },
  { symbol: "mm", dimension: [1, 0, 0, 0, 0, 0, 0], factor: 1e-3 },
  { symbol: "kg", dimension: [0, 1, 0, 0, 0, 0, 0], factor: 1 },
  { symbol: "g", dimension: [0, 1, 0, 0, 0, 0, 0], factor: 1e-3 },
  { symbol: "s", dimension: [0, 0, 1, 0, 0, 0, 0], factor: 1 },
  { symbol: "min", dimension: [0, 0, 1, 0, 0, 0, 0], factor: 60 },
  { symbol: "h", dimension: [0, 0, 1, 0, 0, 0, 0], factor: 3600 },
  { symbol: "A", dimension: [0, 0, 0, 1, 0, 0, 0], factor: 1 },
  { symbol: "K", dimension: [0, 0, 0, 0, 1, 0, 0], factor: 1 },
  { symbol: "mol", dimension: [0, 0, 0, 0, 0, 1, 0], factor: 1 },
  { symbol: "cd", dimension: [0, 0, 0, 0, 0, 0, 1], factor: 1 },
  { symbol: "Hz", dimension: [0, 0, -1, 0, 0, 0, 0], factor: 1 },
  { symbol: "N", dimension: [1, 1, -2, 0, 0, 0, 0], factor: 1 },
  { symbol: "J", dimension: [2, 1, -2, 0, 0, 0, 0], factor: 1 },
  { symbol: "W", dimension: [2, 1, -3, 0, 0, 0, 0], factor: 1 },
  { symbol: "Pa", dimension: [-1, 1, -2, 0, 0, 0, 0], factor: 1 },
  { symbol: "C", dimension: [0, 0, 1, 1, 0, 0, 0], factor: 1 },
  { symbol: "V", dimension: [2, 1, -3, -1, 0, 0, 0], factor: 1 },
];

const registry = new Map(definitions.map((unit) => [unit.symbol, unit]));

export function getUnit(symbol: string): UnitDefinition {
  const unit = registry.get(symbol);
  if (!unit) throw new RangeError(`Unknown unit: ${symbol}`);
  return unit;
}

export function convert(value: number, from: string, to: string): number {
  if (!Number.isFinite(value)) throw new RangeError("Value must be finite");
  const source = getUnit(from);
  const target = getUnit(to);
  if (!sameDimension(source.dimension, target.dimension)) {
    throw new RangeError(`Incompatible units: ${from} and ${to}`);
  }
  const result = value * source.factor / target.factor;
  if (!Number.isFinite(result)) throw new RangeError("Conversion overflow");
  return result;
}
