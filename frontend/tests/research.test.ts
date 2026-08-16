import { describe, expect, it } from "vitest";
import { createResearch } from "../lib/research";

describe("createResearch", () => {
  it("starts a new research record with no frozen analysis blocks", () => {
    const research = createResearch({ name: "测试研究", question: "查看招聘记录" });

    expect(research.analysisBlocks).toEqual([]);
  });
});
