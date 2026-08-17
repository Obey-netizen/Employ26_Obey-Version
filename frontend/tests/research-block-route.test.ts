import { describe, expect, it } from "vitest";
import { GET } from "../app/research-api/research/[id]/blocks/route";

describe("legacy research analysis-block route", () => {
  it("preserves the request method boundary by redirecting reads to FastAPI", async () => {
    const response = await GET(
      new Request("http://localhost:3000/research-api/research/research-123/blocks"),
      { params: Promise.resolve({ id: "research-123" }) },
    );

    expect(response.status).toBe(307);
    expect(response.headers.get("location")).toBe("http://localhost:3000/api/research/research-123/blocks");
  });
});
