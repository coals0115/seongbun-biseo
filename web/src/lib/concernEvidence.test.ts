import { describe, expect, it } from "vitest";
import { evidenceIngsFor, TOPIC } from "@core/mod.ts";
import { concernEvidence, inciOfTopic, topicIdOfInci } from "./concernEvidence";

describe("concernEvidence", () => {
  it("이 고민 낱말에 맞는 쓰임새 줄 가운데 등급이 가장 높은 줄을 근거 정리 글 그대로 준다", () => {
    const e = concernEvidence("acne", "살리실릭애씨드")!;
    expect(e.topicId).toBe("bha");
    expect(e.use).toBe("여드름 병변");
    expect(e.grade).toBe(3);
    const row = TOPIC.bha.rows.find((r) => r[0] === "여드름 병변")!;
    expect([e.text, e.source]).toEqual([row[2], row[3]]);
  });
  it("근거 정리가 없거나 그 고민으로 본 줄이 없으면 null", () => {
    expect(concernEvidence("acne", "글리세린")).toBeNull();
    expect(concernEvidence("acne", "나이아신아마이드")).toBeNull();
    expect(concernEvidence("wrinkle", "레티놀")).toBeNull();
  });
  it("처방 농도 근거뿐인 성분은 등급 2로 나온다(「근거 있음」이 아니다)", () => {
    expect(concernEvidence("acne", "아젤라익애씨드")!.grade).toBe(2);
  });
  it("가성비 주제(나이아신아마이드·비타민C)는 대표 표기로 찾는다", () => {
    expect(topicIdOfInci("나이아신아마이드")).toBe("nia");
    expect(concernEvidence("oil", "나이아신아마이드")).toMatchObject({ use: "피지 줄이기", grade: 3, topicId: "nia" });
    // 대표 표기가 아닌 유도체는 주제로 읽지 않는다
    expect(topicIdOfInci("에틸아스코빌에텔")).toBeNull();
  });
  it("코어의 evidenceIngsFor 가 고른 성분은 모두 등급 3 이상으로 나온다", () => {
    for (const c of ["acne", "dry", "sens", "tone", "oil", "red", "pore", "wrinkle"] as const) {
      for (const e of evidenceIngsFor(c)) expect(concernEvidence(c, e.inci)!.grade).toBeGreaterThanOrEqual(3);
    }
  });
});

describe("inciOfTopic: 옛 /topic/:id 를 넘길 성분 표기", () => {
  it("주제의 첫 전성분 표기, 없으면 가성비 성분의 대표 표기", () => {
    expect(inciOfTopic("bha")).toBe("살리실릭애씨드");
    expect(inciOfTopic("vc")).toBe("아스코빅애씨드");
    expect(inciOfTopic("pdrn")).toBe("소듐디엔에이");
    expect(inciOfTopic("nia")).toBe("나이아신아마이드");
  });
  it("모든 주제가 성분 표기를 갖고, 그 표기로 다시 같은 주제를 찾는다", () => {
    for (const id of Object.keys(TOPIC)) expect(topicIdOfInci(inciOfTopic(id)!)).toBe(id);
  });
  it("없는 주제는 null", () => {
    expect(inciOfTopic("nope")).toBeNull();
    expect(inciOfTopic("constructor")).toBeNull();
  });
});
