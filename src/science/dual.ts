/** Forward-mode dual number carrying a dense gradient vector. */
/**
 * Computes a*b + c*d while avoiding overflow in either product when the
 * finite sum is representable. Products are decomposed into binary mantissas
 * and exponents, aligned, added, then rescaled.
 */
function sumProducts(a: number, b: number, c: number, d: number): number {
  const decompose = (value: number): readonly [number, number] => {
    if (value === 0) return [0, 0];
    const sign = value < 0 ? -1 : 1;
    let magnitude = Math.abs(value);
    let adjustment = 0;
    if (magnitude < 2 ** -1022) {
      magnitude *= 2 ** 54;
      adjustment = -54;
    }
    const exponent = Math.floor(Math.log2(magnitude)) + 1;
    const power = exponent === 1024 ? magnitude * (2 ** -1024) : magnitude / (2 ** exponent);
    return [sign * power, exponent + adjustment];
  };
  const [am, ae] = decompose(a);
  const [bm, be] = decompose(b);
  const [cm, ce] = decompose(c);
  const [dm, de] = decompose(d);
  const p = am * bm;
  const q = cm * dm;
  const pe = ae + be;
  const qe = ce + de;
  if (p === 0) return scaleBinary(q, qe);
  if (q === 0) return scaleBinary(p, pe);
  const commonExponent = Math.max(pe, qe);
  const aligned = p * (2 ** Math.max(-1074, pe - commonExponent)) +
    q * (2 ** Math.max(-1074, qe - commonExponent));
  return aligned === 0 ? 0 : scaleBinary(aligned, commonExponent);
}

function scaleBinary(value: number, exponent: number): number {
  if (value === 0) return 0;
  let result = value;
  let remaining = exponent;
  while (remaining > 1023) {
    result *= 2 ** 1023;
    remaining -= 1023;
    if (!Number.isFinite(result)) return result;
  }
  while (remaining < -1022) {
    result *= 2 ** -1022;
    remaining += 1022;
    if (result === 0) return 0;
  }
  return result * (2 ** remaining);
}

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
    return new Dual(this.value + other.value, this.gradient.map((x, i) => x + other.gradient[i]!));
  }

  sub(other: Dual): Dual {
    this.#assertSameDimension(other);
    return new Dual(this.value - other.value, this.gradient.map((x, i) => x - other.gradient[i]!));
  }

  mul(other: Dual): Dual {
    this.#assertSameDimension(other);
    return new Dual(this.value * other.value,
      this.gradient.map((x, i) => sumProducts(x, other.value, this.value, other.gradient[i]!)));
  }

  div(other: Dual): Dual {
    this.#assertSameDimension(other);
    if (other.value === 0) throw new RangeError("Division by zero");
    const quotient = this.value / other.value;
    return new Dual(quotient, this.gradient.map((x, i) => {
      const numerator = sumProducts(x, 1, -quotient, other.gradient[i]!);
      // If the numerator itself is outside the number range, divide the
      // terms first: the final quotient derivative may still be representable.
      return Number.isFinite(numerator)
        ? numerator / other.value
        : x / other.value - quotient * (other.gradient[i]! / other.value);
    }));
  }

  sin(): Dual {
    return new Dual(Math.sin(this.value), this.gradient.map((x) => Math.cos(this.value) * x));
  }

  cos(): Dual {
    return new Dual(Math.cos(this.value), this.gradient.map((x) => -Math.sin(this.value) * x));
  }

  exp(): Dual {
    const result = Math.exp(this.value);
    return new Dual(result, this.gradient.map((x) => {
      const direct = result * x;
      // exp(value) can underflow to zero while exp(value) * gradient is
      // still representable. Combine logarithms before exponentiation.
      if (direct === 0 && result === 0 && x !== 0) {
        return Math.sign(x) * Math.exp(this.value + Math.log(Math.abs(x)));
      }
      return direct;
    }));
  }

  log(): Dual {
    if (this.value <= 0) throw new RangeError("Logarithm requires a positive value");
    return new Dual(Math.log(this.value), this.gradient.map((x) => x / this.value));
  }

  sqrt(): Dual {
    if (this.value < 0) throw new RangeError("Square root requires a non-negative value");
    if (this.value === 0) {
      if (this.gradient.some((x) => x !== 0)) throw new RangeError("Square root derivative is undefined at zero");
      return new Dual(0, this.gradient);
    }
    const result = Math.sqrt(this.value);
    return new Dual(result, this.gradient.map((x) => x / (2 * result)));
  }

  pow(exponent: number): Dual {
    if (!Number.isFinite(exponent) ||
        (this.value < 0 && !Number.isInteger(exponent)) ||
        (this.value === 0 && exponent < 1)) {
      throw new RangeError("Power is outside the real differentiable domain");
    }
    const result = this.value ** exponent;
    const derivativePower = exponent === 0 ? 0 : this.value ** (exponent - 1);
    const gradient = this.gradient.map((x) => {
      if (exponent === 0 || x === 0) return 0;
      const derivative = exponent * derivativePower;
      const direct = derivative * x;
      if (Number.isFinite(direct) && !(direct === 0 && derivativePower === 0 && x !== 0)) return direct;

      // Recover a representable derivative when an intermediate product
      // overflows or underflows. This fallback is intentionally limited to
      // positive bases; negative bases with integer exponents retain the direct IEEE path.
      if (this.value > 0) {
        const logMagnitude = Math.log(Math.abs(exponent)) +
          (exponent - 1) * Math.log(this.value) + Math.log(Math.abs(x));
        const magnitude = Math.exp(logMagnitude);
        return Math.sign(exponent) * Math.sign(x) * magnitude;
      }
      return direct;
    });
    return new Dual(result, gradient);
  }
}
