import { Rational } from "./rational.js";

/** Closed interval with exact rational endpoints. */
export class RationalInterval {
  readonly lower: Rational;
  readonly upper: Rational;

  constructor(lower: Rational, upper: Rational) {
    if (lower.compare(upper) > 0) throw new RangeError("Interval lower bound exceeds upper bound");
    this.lower = lower;
    this.upper = upper;
  }

  static point(value: Rational): RationalInterval {
    return new RationalInterval(value, value);
  }

  add(other: RationalInterval): RationalInterval {
    return new RationalInterval(this.lower.add(other.lower), this.upper.add(other.upper));
  }

  subtract(other: RationalInterval): RationalInterval {
    return new RationalInterval(this.lower.subtract(other.upper), this.upper.subtract(other.lower));
  }

  multiply(other: RationalInterval): RationalInterval {
    const products = [
      this.lower.multiply(other.lower),
      this.lower.multiply(other.upper),
      this.upper.multiply(other.lower),
      this.upper.multiply(other.upper),
    ];
    let lower = products[0]!;
    let upper = products[0]!;
    for (const candidate of products.slice(1)) {
      if (candidate.compare(lower) < 0) lower = candidate;
      if (candidate.compare(upper) > 0) upper = candidate;
    }
    return new RationalInterval(lower, upper);
  }

  divide(other: RationalInterval): RationalInterval {
    const zero = Rational.parse("0");
    if (other.lower.compare(zero) <= 0 && other.upper.compare(zero) >= 0) {
      throw new RangeError("Divisor interval contains zero");
    }
    const reciprocals = [
      new Rational(1n).divide(other.lower),
      new Rational(1n).divide(other.upper),
    ];
    const reciprocal = new RationalInterval(
      reciprocals[0]!.compare(reciprocals[1]!) <= 0 ? reciprocals[0]! : reciprocals[1]!,
      reciprocals[0]!.compare(reciprocals[1]!) >= 0 ? reciprocals[0]! : reciprocals[1]!,
    );
    return this.multiply(reciprocal);
  }

  contains(value: Rational): boolean {
    return this.lower.compare(value) <= 0 && this.upper.compare(value) >= 0;
  }

  toString(): string {
    return `[${this.lower.toString()}, ${this.upper.toString()}]`;
  }
}
