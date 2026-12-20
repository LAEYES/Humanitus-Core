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
    if (!Number.isInteger(dimension) || dimension < 0) throw new RangeError("Invalid gradient dimension");
    return new Dual(value, Array<number>(dimension).fill(0));
  }
  static variable(value: number, dimension: number, index: number): Dual {
    if (!Number.isInteger(index) || index < 0 || index >= dimension) throw new RangeError("Variable index out of range");
    const g = Array<number>(dimension).fill(0); g[index] = 1;
    return new Dual(value, g);
  }
  #same(other: Dual): void {
    if (this.gradient.length !== other.gradient.length) throw new RangeError("Gradient dimensions must match");
  }
  add(b: Dual): Dual { this.#same(b); return new Dual(this.value + b.value, this.gradient.map((x, i) => x + b.gradient[i]!)); }
  sub(b: Dual): Dual { this.#same(b); return new Dual(this.value - b.value, this.gradient.map((x, i) => x - b.gradient[i]!)); }
  mul(b: Dual): Dual { this.#same(b); return new Dual(this.value * b.value, this.gradient.map((x, i) => x * b.value + this.value * b.gradient[i]!)); }
  div(b: Dual): Dual {
    this.#same(b); if (b.value === 0) throw new RangeError("Division by zero");
    const den = b.value * b.value;
    return new Dual(this.value / b.value, this.gradient.map((x, i) => (x * b.value - this.value * b.gradient[i]!) / den));
  }
  sin(): Dual { return new Dual(Math.sin(this.value), this.gradient.map((x) => Math.cos(this.value) * x)); }
  cos(): Dual { return new Dual(Math.cos(this.value), this.gradient.map((x) => -Math.sin(this.value) * x)); }
  exp(): Dual { const y = Math.exp(this.value); return new Dual(y, this.gradient.map((x) => y * x)); }
  log(): Dual { if (this.value <= 0) throw new RangeError("Logarithm requires a positive value"); return new Dual(Math.log(this.value), this.gradient.map((x) => x / this.value)); }
  sqrt(): Dual { if (this.value < 0) throw new RangeError("Square root requires a non-negative value"); if (this.value === 0 && this.gradient.some((x) => x !== 0)) throw new RangeError("Square root derivative is undefined at zero"); const y = Math.sqrt(this.value); return new Dual(y, this.gradient.map((x) => x / (2 * y))); }
  pow(exponent: number): Dual {
    if (!Number.isFinite(exponent) || (this.value < 0 && !Number.isInteger(exponent)) || (this.value === 0 && exponent < 1)) throw new RangeError("Power is outside the real differentiable domain");
    const y = this.value ** exponent;
    const factor = exponent === 0 ? 0 : exponent * this.value ** (exponent - 1);
    return new Dual(y, this.gradient.map((x) => factor * x));
  }
}
