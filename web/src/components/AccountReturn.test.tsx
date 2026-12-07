import { describe, expect, it, vi } from "vitest";

vi.mock("../lib/supabase", () => ({ supabase: { auth: {} } }));

import type { RuleId } from "@core/mod.ts";
import { applyCarry } from "./AccountReturn";

const carry = { from: "anon", concerns: ["acne"], rules: ["frag"], refs: { acne: "좁쌀" }, shelf: ["A1", "B2"] };

function account(over: { concerns?: string[]; rules?: string[]; shelf?: string[] } = {}) {
  return {
    concerns: (over.concerns ?? []) as never,
    rules: new Set<RuleId>((over.rules ?? []) as RuleId[]),
    shelf: over.shelf ?? [],
    setConcerns: vi.fn(async () => {}),
    setRule: vi.fn(async () => {}),
    setRef: vi.fn(async () => {}),
    addToShelf: vi.fn(async () => {}),
  };
}

describe("이 기기에서 고른 것을 계정에 더하기", () => {
  it("담은 제품은 합친다(계정에 이미 있는 것은 다시 담지 않는다)", async () => {
    const d = account({ shelf: ["B2"] });
    await applyCarry(carry, d);
    expect(d.addToShelf.mock.calls).toEqual([["A1"]]);
  });

  it("계정에 고민·피하고 싶은 것이 없으면 옮긴다", async () => {
    const d = account();
    await applyCarry(carry, d);
    expect(d.setConcerns).toHaveBeenCalledWith(["acne"]);
    expect(d.setRef).toHaveBeenCalledWith("acne", "좁쌀");
    expect(d.setRule).toHaveBeenCalledWith("frag", true);
  });

  it("계정에 이미 있으면 기존 계정 것을 쓴다", async () => {
    const d = account({ concerns: ["dry"], rules: ["come"] });
    await applyCarry(carry, d);
    expect(d.setConcerns).not.toHaveBeenCalled();
    expect(d.setRule).not.toHaveBeenCalled();
  });
});
