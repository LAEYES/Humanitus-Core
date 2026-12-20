/**
 * Dense covariance matrix utilities.
 * PSD and symmetry checks are floating-point checks with scale-aware tolerance,
 * not formal proofs. Inputs are copied to prevent external mutation.
 */
export class CovarianceMatrix {
  readonly size: number;
  readonly #values: readonly (readonly number[])[];

  constructor(values: readonly (readonly number[])[], tolerance = 1e-12) {
    if (!Number.isFinite(tolerance) || tolerance < 0) throw new RangeError("Invalid tolerance");
    const n = values.length;
    if (n === 0 || values.some((row) => row.length !== n)) {
      throw new RangeError("Covariance matrix must be non-empty and square");
    }
    const a = values.map((row) => row.map((v) => {
      if (!Number.isFinite(v)) throw new RangeError("Covariance entries must be finite");
      return v;
    }));
    const scale = a.reduce((maximum, row) =>\n      row.reduce((rowMaximum, value) => Math.max(rowMaximum, Math.abs(value)), maximum), 0);
    const eps = tolerance * scale;
    for (let i = 0; i < n; i++) {
      if (a[i]![i]! < -eps) throw new RangeError("Covariance diagonal must be non-negative");
      for (let j = i + 1; j < n; j++) {
        if (Math.abs(a[i]![j]! - a[j]![i]!) > eps) {
          throw new RangeError("Covariance matrix must be symmetric");
        }
      }
    }
    // Symmetrize only within the accepted tolerance.
    for (let i = 0; i < n; i++) for (let j = i + 1; j < n; j++) {
      const mean = (a[i]![j]! + a[j]![i]!) / 2;
      a[i]![j] = mean; a[j]![i] = mean;
    }
    // Semidefinite LDLᵀ test; zero pivots require a zero residual column.
    const l: number[][] = Array.from({ length: n }, (_, i) =>
      Array.from({ length: n }, (_, j): number => i === j ? 1 : 0));
    const d = Array<number>(n).fill(0);
    for (let k = 0; k < n; k++) {
      let pivot = a[k]![k]!;
      for (let s = 0; s < k; s++) pivot -= l[k]![s]! * l[k]![s]! * d[s]!;
      if (pivot < -eps) throw new RangeError("Covariance matrix must be positive semidefinite");
      if (Math.abs(pivot) <= eps) {
        d[k] = 0;
        for (let i = k + 1; i < n; i++) {
          let residual = a[i]![k]!;
          for (let s = 0; s < k; s++) residual -= l[i]![s]! * l[k]![s]! * d[s]!;
          if (Math.abs(residual) > eps) {
            throw new RangeError("Covariance matrix must be positive semidefinite");
          }
          l[i]![k] = 0;
        }
      } else {
        d[k] = pivot;
        for (let i = k + 1; i < n; i++) {
          let residual = a[i]![k]!;
          for (let s = 0; s < k; s++) residual -= l[i]![s]! * l[k]![s]! * d[s]!;
          l[i]![k] = residual / pivot;
        }
      }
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
        for (let k = 0; k < n; k++) sum += jacobian[i]![k]! * this.#values[k]![j]!;
        return sum;
      }));
    const result = Array.from({ length: m }, (_, i) =>
      Array.from({ length: m }, (_, j) => {
        let sum = 0;
        for (let k = 0; k < n; k++) sum += temp[i]![k]! * jacobian[j]![k]!;
        return sum;
      }));
    return new CovarianceMatrix(result);
  }
}
