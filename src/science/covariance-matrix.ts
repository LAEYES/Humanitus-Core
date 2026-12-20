/**
 * Dense covariance matrix utilities.
 *
 * Symmetry is checked pairwise using a relative tolerance. Positive
 * semidefiniteness is checked on a diagonally normalized correlation matrix
 * with symmetric diagonal pivoting. These floating-point checks are not
 * formal proofs and do not certify measurement or model validity.
 */
export class CovarianceMatrix {
  readonly size: number;
  readonly #values: readonly (readonly number[])[];

  constructor(values: readonly (readonly number[])[], tolerance = 1e-12) {
    if (!Number.isFinite(tolerance) || tolerance < 0 || tolerance >= 1) throw new RangeError("Invalid tolerance");
    const n = values.length;
    if (n === 0 || values.some((row) => row.length !== n)) {
      throw new RangeError("Covariance matrix must be non-empty and square");
    }
    const a = values.map((row) => row.map((v) => {
      if (!Number.isFinite(v)) throw new RangeError("Covariance entries must be finite");
      return v;
    }));

    for (let i = 0; i < n; i++) {
      // A covariance diagonal is a variance and cannot be negative. Do not
      // compare it with a matrix-global scale: that can hide invalid values.
      if (a[i]![i]! < 0) {
        throw new RangeError("Covariance diagonal must be non-negative");
      }
      for (let j = i + 1; j < n; j++) {
        const x = a[i]![j]!, y = a[j]![i]!;
        const pairScale = Math.max(Math.abs(x), Math.abs(y));
        if (Math.abs(x - y) > tolerance * pairScale) {
          throw new RangeError("Covariance matrix must be symmetric");
        }
        const mean = x / 2 + y / 2;
        a[i]![j] = mean;
        a[j]![i] = mean;
      }
    }

    // Normalize by standard deviations to remove covariance scale disparity.
    const standardDeviations = a.map((row, i) => Math.sqrt(row[i]!));
    const normalized = Array.from({ length: n }, (_, i) =>
      Array.from({ length: n }, (_, j) => {
        if (i === j) return rowDiagonal(a, i) === 0 ? 0 : 1;
        const denominator = standardDeviations[i]! * standardDeviations[j]!;
        if (denominator === 0) {
          if (a[i]![j] !== 0) {
            throw new RangeError("Covariance matrix must be positive semidefinite");
          }
          return 0;
        }
        const value = a[i]![j]! / denominator;
        if (!Number.isFinite(value)) {
          throw new RangeError("Covariance matrix must be positive semidefinite");
        }
        return value;
      }));

    // Symmetric diagonal-pivoted Schur-complement test on the normalized matrix.
    for (let k = 0; k < n; k++) {
      let pivotIndex = k;
      for (let i = k + 1; i < n; i++) {
        if (normalized[i]![i]! > normalized[pivotIndex]![pivotIndex]!) pivotIndex = i;
      }
      if (pivotIndex !== k) {
        [normalized[k], normalized[pivotIndex]] = [normalized[pivotIndex]!, normalized[k]!];
        for (let i = 0; i < n; i++) {
          const value = normalized[i]![k]!;
          normalized[i]![k] = normalized[i]![pivotIndex]!;
          normalized[i]![pivotIndex] = value;
        }
      }
      const pivot = normalized[k]![k]!;
      if (pivot < -tolerance) {
        throw new RangeError("Covariance matrix must be positive semidefinite");
      }
      if (pivot <= tolerance) {
        for (let i = k; i < n; i++) for (let j = k; j < n; j++) {
          if (Math.abs(normalized[i]![j]!) > tolerance) {
            throw new RangeError("Covariance matrix must be positive semidefinite");
          }
        }
        break;
      }
      for (let i = k + 1; i < n; i++) {
        for (let j = i; j < n; j++) {
          const updated = normalized[j]![i]! -
            (normalized[i]![k]! * normalized[j]![k]!) / pivot;
          if (!Number.isFinite(updated)) {
            throw new RangeError("Covariance matrix must be positive semidefinite");
          }
          normalized[j]![i] = updated;
          normalized[i]![j] = updated;
        }
      }
      for (let i = k + 1; i < n; i++) normalized[i]![k] = 0;
      for (let j = k + 1; j < n; j++) normalized[k]![j] = 0;
    }

    this.size = n;
    this.#values = a.map((row) => Object.freeze(row.slice()));
  }

  at(row: number, column: number): number {
    if (!Number.isInteger(row) || !Number.isInteger(column) ||
        row < 0 || column < 0 || row >= this.size || column >= this.size) {
      throw new RangeError("Covariance index out of range");
    }
    return this.#values[row]![column]!;
  }

  toArray(): number[][] { return this.#values.map((row) => [...row]); }

  /** Computes J Σ Jᵀ, where J is output-dimension × input-dimension. */
  propagate(jacobian: readonly (readonly number[])[]): CovarianceMatrix {
    if (jacobian.length === 0 || jacobian.some((row) => row.length !== this.size)) {
      throw new RangeError("Jacobian must have one column per input variable");
    }
    if (jacobian.some((row) => row.some((v) => !Number.isFinite(v)))) {
      throw new RangeError("Jacobian entries must be finite");
    }
    const m = jacobian.length, n = this.size;
    const temp = Array.from({ length: m }, (_, i) =>
      Array.from({ length: n }, (_, j) => {
        let sum = 0;
        for (let k = 0; k < n; k++) { sum += jacobian[i]![k]! * this.#values[k]![j]!; if (!Number.isFinite(sum)) throw new RangeError("Covariance propagation overflow"); }
        return sum;
      }));
    // Compute one triangle only. Independent evaluation of (i,j) and (j,i)
    // can accumulate terms in different orders and introduce artificial
    // asymmetry into an exactly symmetric mathematical result.
    const result = Array.from({ length: m }, () => Array<number>(m).fill(0));
    for (let i = 0; i < m; i++) {
      for (let j = i; j < m; j++) {
        let sum = 0;
        for (let k = 0; k < n; k++) {
          sum += temp[i]![k]! * jacobian[j]![k]!;
          if (!Number.isFinite(sum)) throw new RangeError("Covariance propagation overflow");
        }
        result[i]![j] = sum;
        result[j]![i] = sum;
      }
    }
    return new CovarianceMatrix(result);
  }
}

function rowDiagonal(matrix: readonly (readonly number[])[], index: number): number {
  return matrix[index]![index]!;
}
