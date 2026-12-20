/** Forward-mode dual number carrying a dense gradient vector. */
export class Dual {
  readonly value: number;
  readonly gradient: readonly number[];

  constructor(value: number, gradient: readonly number[]) {
    if (!Number.isFinite(value) || gradient.some((x) => !Number.isFinite(x))) {
      throw new RangeError("Dual value and gradient must be finite");
    }
    this.value = value;
    this.gradient = Object.freeze([...gradient]);
  }

  static constant(value: number, dimension: number): Dual {
    if (!Number.isInteger(dimension) || dimension < 0) {
      throw new RangeError("Invalid gradient dimension");
    }
    return new Dual(value, Array<number>(dimension).fill(0));
  }

  static variable(value: number, dimension: number, index: number): Dual {
    if (!Number.isInteger(dimension) || dimension < 1 ||
        !Number.isInteger(index) || index < 0 || index >= dimension) {
      throw new RangeError("Variable index out of range");
    }
    const gradient = Array<number>(dimension).fill(0);
    gradient[index] = 1;
    return new Dual(value, gradient);
  }

  #assertSameDimension(other: Dual): void {
    if (this.gradient.length !== other.gradient.length) {
      throw new RangeError("Gradient dimensions must match");
    }
  }

  add(other: Dual): Dual {
    this.#assertSameDimension(other);
    return new Dual(
      this.value + other.value,
      this.gradient.map((x, i) => x + other.gradient[i]!),
    );
  }

  sub(other: Dual): Dual {
    this.#assertSameDimension(other);
    return new Dual(
      this.value - other.value,
      this.gradient.map((x, i) => x - other.gradient[i]!),
    );
  }

  mul(other: Dual): Dual {
    this.#assertSameDimension(other);
    return new Dual(
      this.value * other.value,
      this.gradient.map((x, i) =>
        x * other.value + this.value * other.gradient[i]!),
    );
  }

  div(other: Dual): Dual {
    this.#assertSameDimension(other);
    if (other.value === 0) throw new RangeError("Division by zero");
    const denominator = other.value * other.value;
    return new Dual(
      this.value / other.value,
      this.gradient.map((x, i) =>
        (x * other.value - this.value * other.gradient[i]!) / denominator),
    );
  }

  sin(): Dual {
    return new Dual(
      Math.sin(this.value),
      this.gradient.map((x) => Math.cos(this.value) * x),
    );
  }

  cos(): Dual {
    return new Dual(
      Math.cos(this.value),
      this.gradient.map((x) => -Math.sin(this.value) * x),
    );
  }

  exp(): Dual {
    const result = Math.exp(this.value);
    return new Dual(result, this.gradient.map((x) => result * x));
  }

  log(): Dual {
    if (this.value <= 0) {
      throw new RangeError("Logarithm requires a positive value");
    }
    return new Dual(
      Math.log(this.value),
      this.gradient.map((x) => x / this.value),
    );
  }

  sqrt(): Dual {
    if (this.value < 0) {
      throw new RangeError("Square root requires a non-negative value");
    }
    if (this.value === 0) {
      if (this.gradient.some((x) => x !== 0)) {
        throw new RangeError("Square root derivative is undefined at zero");
      }
      return new Dual(0, this.gradient);
    }
    const result = Math.sqrt(this.value);
    return new Dual(
      result,
      this.gradient.map((x) => x / (2 * result)),
    );
  }

  pow(exponent: number): Dual {
    if (!Number.isFinite(exponent) ||
        (this.value < 0 && !Number.isInteger(exponent)) ||
        (this.value === 0 && exponent < 1)) {
      throw new RangeError("Power is outside the real differentiable domain");
    }
    const result = this.value ** exponent;
    const derivative = exponent === 0
      ? 0
      : exponent * this.value ** (exponent - 1);
    return new Dual(
      result,
      this.gradient.map((x) => derivative * x),
    );
  }
}
