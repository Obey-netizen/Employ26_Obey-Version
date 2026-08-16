import { describe, expect, it } from "vitest";
import { createResearch, normalizeResearch } from "../lib/research";

describe("createResearch", () => {
  it("starts a new research record with no frozen analysis blocks", () => {
    const research = createResearch({ name: "测试研究", question: "查看招聘记录" });

    expect(research.analysisBlocks).toEqual([]);
  });

  it("normalizes a legacy stored research record without analysis blocks", () => {
    const current = createResearch({ name: "历史研究", question: "查看招聘记录" });
    const { analysisBlocks: _analysisBlocks, ...legacy } = current;

    expect(normalizeResearch(legacy)).toMatchObject({ id: current.id, analysisBlocks: [] });
  });
});
