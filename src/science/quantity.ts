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
  if (![result.value, result.uncertainty].every(Number.isFinite) || result.uncertainty < 0) {
    throw new RangeError("Arithmetic overflow or invalid propagated uncertainty");
  }
  return result;
}

function covarianceOf(a: Quantity, b: Quantity, covariance: number): number {
  if (!Number.isFinite(covariance)) throw new RangeError("Covariance must be finite");
  const bound = a.uncertainty * b.uncertainty;
  if (Math.abs(covariance) > bound + Number.EPSILON * Math.max(1, bound) * 8) {
    throw new RangeError("Covariance violates the Cauchy-Schwarz bound");
  }
  return covariance;
}

function propagatedVariance(da: number, db: number, a: Quantity, b: Quantity, covariance: number): number {
  const variance = da * da * a.uncertainty ** 2 +
    db * db * b.uncertainty ** 2 + 2 * da * db * covariance;
  if (variance < -Number.EPSILON * Math.max(1, Math.abs(variance)) * 16) {
    throw new RangeError("Propagated variance is negative");
  }
  return Math.max(0, variance);
}

export function add(a: Quantity, b: Quantity, covariance = 0): Quantity {
  assertCompatible(a, b);
  const cov = covarianceOf(a, b, covariance);
  return checked({ value: a.value + b.value, dimension: a.dimension,
    uncertainty: Math.sqrt(propagatedVariance(1, 1, a, b, cov)) });
}

export function subtract(a: Quantity, b: Quantity, covariance = 0): Quantity {
  assertCompatible(a, b);
  const cov = covarianceOf(a, b, covariance);
  return checked({ value: a.value - b.value, dimension: a.dimension,
    uncertainty: Math.sqrt(propagatedVariance(1, -1, a, b, cov)) });
}

/** First-order Taylor propagation with optional covariance in coherent SI units. */
export function multiply(a: Quantity, b: Quantity, covariance = 0): Quantity {
  const cov = covarianceOf(a, b, covariance);
  const uncertainty = Math.sqrt(propagatedVariance(b.value, a.value, a, b, cov));
  return checked({ value: a.value * b.value,
    dimension: multiplyDimensions(a.dimension, b.dimension), uncertainty });
}

/** First-order Taylor propagation with optional covariance in coherent SI units. */
export function divide(a: Quantity, b: Quantity, covariance = 0): Quantity {
  if (b.value === 0) throw new RangeError("Division by zero");
  const cov = covarianceOf(a, b, covariance);
  const da = 1 / b.value;
  const db = -a.value / (b.value * b.value);
  const uncertainty = Math.sqrt(propagatedVariance(da, db, a, b, cov));
  return checked({ value: a.value / b.value,
    dimension: divideDimensions(a.dimension, b.dimension), uncertainty });
}
