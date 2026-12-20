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
      if (a[i]![i]! < 0) throw new RangeError("Covariance diagonal must be non-negative");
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

    const standardDeviations = a.map((row, i) => Math.sqrt(row[i]!));
    const normalized = Array.from({ length: n }, (_, i) =>
      Array.from({ length: n }, (_, j) => {
        if (i === j) return a[i]![i] === 0 ? 0 : 1;
        const denominator = standardDeviations[i]! * standardDeviations[j]!;
        if (denominator === 0) {
          if (a[i]![j] !== 0) throw new RangeError("Covariance matrix must be positive semidefinite");
          return 0;
        }
        const value = a[i]![j]! / denominator;
        if (!Number.isFinite(value)) throw new RangeError("Covariance matrix must be positive semidefinite");
        return value;
      }));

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
      if (pivot < -tolerance) throw new RangeError("Covariance matrix must be positive semidefinite");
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
          if (!Number.isFinite(updated)) throw new RangeError("Covariance matrix must be positive semidefinite");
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

  /** Computes J Σ Jᵀ after scaling each Jacobian row to avoid avoidable intermediate overflow. */
  propagate(jacobian: readonly (readonly number[])[]): CovarianceMatrix {
    if (jacobian.length === 0 || jacobian.some((row) => row.length !== this.size)) {
      throw new RangeError("Jacobian must have one column per input variable");
    }
    if (jacobian.some((row) => row.some((v) => !Number.isFinite(v)))) {
      throw new RangeError("Jacobian entries must be finite");
    }
    const m = jacobian.length, n = this.size;
    const rowScales = jacobian.map((row) => Math.max(...row.map(Math.abs)));
    const scaled = jacobian.map((row, i) =>
      row.map((value) => rowScales[i] === 0 ? 0 : value / rowScales[i]!));
    const temp = Array.from({ length: m }, (_, i) =>
      Array.from({ length: n }, (_, j) => {
        let sum = 0;
        for (let k = 0; k < n; k++) {
          sum += scaled[i]![k]! * this.#values[k]![j]!;
          if (!Number.isFinite(sum)) throw new RangeError("Covariance propagation overflow");
        }
        return sum;
      }));
    const result = Array.from({ length: m }, () => Array<number>(m).fill(0));
    const unitRoundoff = Number.EPSILON / 2;
    const gamma = (operations: number): number => {
      const product = operations * unitRoundoff;
      return product >= 1 ? Number.POSITIVE_INFINITY : product / (1 - product);
    };
    for (let i = 0; i < m; i++) {
      for (let j = i; j < m; j++) {
        let normalizedValue = 0;
        let absoluteSecondStageSum = 0;
        for (let k = 0; k < n; k++) {
          const term = temp[i]![k]! * scaled[j]![k]!;
          normalizedValue += term;
          absoluteSecondStageSum += Math.abs(term);
          if (!Number.isFinite(normalizedValue) || !Number.isFinite(absoluteSecondStageSum)) {
            throw new RangeError("Covariance propagation overflow");
          }
        }

        let value = normalizedValue;
        if (i === j && normalizedValue < 0) {
          // Bound rounding from both matrix-product stages. Only a negative
          // diagonal within this computed forward-error bound is rounded to
          // zero; materially negative variances remain hard failures.
          let firstStageErrorScale = 0;
          for (let k = 0; k < n; k++) {
            let innerAbsoluteSum = 0;
            for (let l = 0; l < n; l++) {
              innerAbsoluteSum += Math.abs(scaled[i]![l]! * this.#values[l]![k]!);
            }
            firstStageErrorScale += Math.abs(scaled[i]![k]!) * innerAbsoluteSum;
          }
          const errorBound =
            gamma(2 * n) * absoluteSecondStageSum +
            gamma(n) * firstStageErrorScale;
          if (!Number.isFinite(errorBound) || -normalizedValue > errorBound) {
            throw new RangeError("Covariance propagation produced a negative variance beyond rounding error");
          }
          value = 0;
        }

        // Preserve exact zero before restoring scales.
        if (value !== 0) {
          // Apply scales sequentially: their product may overflow even when
          // multiplying the normalized covariance by each scale is finite.
          value = (value * rowScales[i]!) * rowScales[j]!;
        }
        if (!Number.isFinite(value)) throw new RangeError("Covariance propagation overflow");
        result[i]![j] = value;
        result[j]![i] = value;
      }
    }
    return new CovarianceMatrix(result);
  }
}
