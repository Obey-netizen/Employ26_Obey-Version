import { NextResponse } from "next/server";
import { insertResearch, listResearch } from "@/lib/research-store";
import type { ResearchInput } from "@/lib/research";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  return NextResponse.json({ items: await listResearch() }, { headers: { "Cache-Control": "no-store" } });
}

export async function POST(request: Request) {
  const input = (await request.json()) as ResearchInput;
  if (!input.name?.trim() || !input.question?.trim()) {
    return NextResponse.json({ detail: "研究名称和研究问题不能为空" }, { status: 422 });
  }
  return NextResponse.json(await insertResearch(input), { status: 201 });
}
