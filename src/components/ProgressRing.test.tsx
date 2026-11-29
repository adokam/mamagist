// Ring math: the empty part of the circle is the circumference times the unfinished share.
import { describe, expect, it } from "vitest";

import { ringStroke } from "./ProgressRing";

describe("ringStroke", () => {
  const radius = 50;
  const full = 2 * Math.PI * radius;

  it("is empty at 0 and full at 1", () => {
    expect(ringStroke(0, radius).offset).toBeCloseTo(full);
    expect(ringStroke(1, radius).offset).toBeCloseTo(0);
    expect(ringStroke(0, radius).circumference).toBeCloseTo(full);
  });
  it("is half full at 0.5", () => {
    expect(ringStroke(0.5, radius).offset).toBeCloseTo(full / 2);
  });
  it("clamps fractions outside 0 to 1", () => {
    expect(ringStroke(-0.5, radius).offset).toBeCloseTo(full);
    expect(ringStroke(1.5, radius).offset).toBeCloseTo(0);
  });
});
