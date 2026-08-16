import { NextResponse } from "next/server";
import { appendAnalysisBlock, getResearch } from "@/lib/research-store";
import type { AnalysisBlock } from "@/lib/analysis-block";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type Context = { params: Promise<{ id: string }> };

export async function GET(_: Request, context: Context) {
  const { id } = await context.params;
  const research = await getResearch(id);
  return research
    ? NextResponse.json({ items: research.analysisBlocks }, { headers: { "Cache-Control": "no-store" } })
    : NextResponse.json({ detail: "研究不存在" }, { status: 404 });
}

export async function POST(request: Request, context: Context) {
  const { id } = await context.params;
  const block = (await request.json()) as AnalysisBlock;
  if (block.kind !== "query-result" || !block.id || block.revision < 1) {
    return NextResponse.json({ detail: "分析块必须来自已完成的公开查询结果" }, { status: 422 });
  }
  const research = await appendAnalysisBlock(id, block);
  return research
    ? NextResponse.json({ items: research.analysisBlocks }, { status: 201 })
    : NextResponse.json({ detail: "研究不存在" }, { status: 404 });
}
