import { describe, expect, it } from "vitest";
import { addWeightEntry, contractionRows, evaluateDangerSigns, feedingSummary, toolsStorageKey, validateWeight, weightSummary } from "./tools";
describe("mother tools", () => {
  it("storage is per user", () => expect(toolsStorageKey("a","weights")).not.toBe(toolsStorageKey("b","weights")));
  it("danger red beats yellow", () => expect(evaluateDangerSigns(["fever","bleeding"]).level).toBe("red"));
  it("danger yellow and green", () => { expect(evaluateDangerSigns(["fever"]).level).toBe("yellow"); expect(evaluateDangerSigns([]).level).toBe("green"); });
  it("weight validates and summarises", () => {
    expect(validateWeight("68,5","2026-12-24","2026-12-24")).toEqual({ok:true,kg:68.5,date:"2026-12-24"});
    expect(validateWeight("10","2026-12-24","2026-12-24").ok).toBe(false);
    const rows=addWeightEntry([{id:"1",kg:60,date:"2026-12-01"}],{id:"2",kg:62.5,date:"2026-12-24"});
    expect(weightSummary(rows).changeFromFirstKg).toBe(2.5);
  });
  it("contraction gap and feeding today", () => {
    const rows=contractionRows([{id:"1",startedAt:"2026-12-24T10:00:00",endedAt:"2026-12-24T10:01:00"},{id:"2",startedAt:"2026-12-24T10:05:00",endedAt:"2026-12-24T10:06:00"}]);
    expect(rows[0]?.gapFromPreviousStartSec).toBe(300);
    expect(feedingSummary([{id:"1",side:"left",startedAt:"2026-12-24T10:00:00",endedAt:"2026-12-24T10:10:00"}],new Date("2026-12-24T12:00:00")).todayCount).toBe(1);
  });
});
