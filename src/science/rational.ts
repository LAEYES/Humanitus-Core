/** Exact base-10 rational arithmetic backed by BigInt; no binary floating-point in operations. */
function gcd(a: bigint, b: bigint): bigint {
  let x = a < 0n ? -a : a;
  let y = b < 0n ? -b : b;
  while (y !== 0n) [x, y] = [y, x % y];
  return x;
}

export class Rational {
  readonly numerator: bigint;
  readonly denominator: bigint;

  constructor(numerator: bigint, denominator = 1n) {
    if (denominator === 0n) throw new RangeError("Denominator cannot be zero");
    const sign = denominator < 0n ? -1n : 1n;
    const divisor = gcd(numerator, denominator);
    this.numerator = (numerator / divisor) * sign;
    this.denominator = (denominator / divisor) * sign;
  }

  static parse(input: string): Rational {
    const value = input.trim();
    const match = /^([+-]?)(\d+)(?:\.(\d*))?(?:[eE]([+-]?\d+))?$/.exec(value);
    if (!match) throw new SyntaxError("Invalid decimal literal");
    const sign = match[1] === "-" ? -1n : 1n;
    const fraction = match[3] ?? "";
    const exponent = Number(match[4] ?? "0");
    if (!Number.isSafeInteger(exponent) || Math.abs(exponent) > 10000) {
      throw new RangeError("Decimal exponent outside supported exact range");
    }
    const digits = BigInt((match[2] + fraction).replace(/^0+(?=\d)/, "")) * sign;
    const scale = fraction.length - exponent;
    return scale >= 0
      ? new Rational(digits, 10n ** BigInt(scale))
      : new Rational(digits * 10n ** BigInt(-scale));
  }

  add(other: Rational): Rational {
    return new Rational(this.numerator * other.denominator + other.numerator * this.denominator,
      this.denominator * other.denominator);
  }

  subtract(other: Rational): Rational {
    return new Rational(this.numerator * other.denominator - other.numerator * this.denominator,
      this.denominator * other.denominator);
  }

  multiply(other: Rational): Rational {
    return new Rational(this.numerator * other.numerator, this.denominator * other.denominator);
  }

  divide(other: Rational): Rational {
    if (other.numerator === 0n) throw new RangeError("Division by zero");
    return new Rational(this.numerator * other.denominator, this.denominator * other.numerator);
  }

  compare(other: Rational): -1 | 0 | 1 {
    const delta = this.numerator * other.denominator - other.numerator * this.denominator;
    return delta < 0n ? -1 : delta > 0n ? 1 : 0;
  }

  toNumber(): number {
    return Number(this.numerator) / Number(this.denominator);
  }

  toString(): string {
    return this.denominator === 1n
      ? this.numerator.toString()
      : `${this.numerator}/${this.denominator}`;
  }
}
