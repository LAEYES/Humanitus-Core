import type { Dimension } from "./dimensions.js";
import { divideDimensions, multiplyDimensions, sameDimension } from "./dimensions.js";
import { getUnit } from "./units.js";

export interface Quantity {
  readonly value: number;
  readonly dimension: Dimension;
  /** Absolute standard uncertainty, in the same coherent SI unit as value. */
  readonly uncertainty: number;
}

export function quantity(value: number, unit: string, uncertainty = 0): Quantity {
  if (!Number.isFinite(value)) throw new RangeError("Quantity value must be finite");
  if (!Number.isFinite(uncertainty) || uncertainty < 0) {
    throw new RangeError("Uncertainty must be finite and non-negative");
  }
  const definition = getUnit(unit);
  const siValue = value * definition.factor;
  const siUncertainty = uncertainty * definition.factor;
  if (!Number.isFinite(siValue) || !Number.isFinite(siUncertainty)) {
    throw new RangeError("Quantity conversion overflow");
  }
  return { value: siValue, dimension: definition.dimension, uncertainty: siUncertainty };
}

function assertCompatible(a: Quantity, b: Quantity): void {
  if (!sameDimension(a.dimension, b.dimension)) throw new RangeError("Dimension mismatch");
}

function checked(result: Quantity): Quantity {
  if (![result.value, result.uncertainty].every(Number.isFinite)) {
    throw new RangeError("Arithmetic overflow");
  }
  return result;
}

export function add(a: Quantity, b: Quantity): Quantity {
  assertCompatible(a, b);
  return checked({ value: a.value + b.value, dimension: a.dimension,
    uncertainty: Math.hypot(a.uncertainty, b.uncertainty) });
}

export function subtract(a: Quantity, b: Quantity): Quantity {
  assertCompatible(a, b);
  return checked({ value: a.value - b.value, dimension: a.dimension,
    uncertainty: Math.hypot(a.uncertainty, b.uncertainty) });
}

/** First-order propagation, assuming statistically independent inputs. */
export function multiply(a: Quantity, b: Quantity): Quantity {
  const uncertainty = Math.hypot(b.value * a.uncertainty, a.value * b.uncertainty);
  return checked({ value: a.value * b.value,
    dimension: multiplyDimensions(a.dimension, b.dimension), uncertainty });
}

/** First-order propagation, assuming statistically independent inputs. */
export function divide(a: Quantity, b: Quantity): Quantity {
  if (b.value === 0) throw new RangeError("Division by zero");
  const uncertainty = Math.hypot(a.uncertainty / b.value,
    (a.value * b.uncertainty) / (b.value * b.value));
  return checked({ value: a.value / b.value,
    dimension: divideDimensions(a.dimension, b.dimension), uncertainty });
}
