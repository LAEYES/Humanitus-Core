import { CovarianceMatrix } from "./covariance-matrix.js";
import { Dual } from "./dual.js";

/** First-order uncertainty propagation for a vector-valued function.
 * The Dual values carry the evaluated outputs and their Jacobian rows.
 * Covariance is propagated as J Σ Jᵀ; no distributional assumptions are made.
 */
export interface PropagatedUncertainty {
  readonly values: readonly number[];
  readonly jacobian: readonly (readonly number[])[];
  readonly covariance: CovarianceMatrix;
}

export function propagateDual(
  outputs: readonly Dual[],
  inputCovariance: CovarianceMatrix,
): PropagatedUncertainty {
  if (outputs.length === 0) {
    throw new RangeError("At least one output Dual is required");
  }
  const dimension = outputs[0]!.gradient.length;
  if (dimension !== inputCovariance.size) {
    throw new RangeError("Dual gradient dimension must match covariance size");
  }
  if (outputs.some((output) => output.gradient.length !== dimension)) {
    throw new RangeError("All output gradients must have the same dimension");
  }

  const jacobian = outputs.map((output) => [...output.gradient]);
  const covariance = inputCovariance.propagate(jacobian);
  return Object.freeze({
    values: Object.freeze(outputs.map((output) => output.value)),
    jacobian: Object.freeze(jacobian.map((row) => Object.freeze(row))),
    covariance,
  });
}
