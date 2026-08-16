import { NextResponse } from "next/server";
import { removeStoredAnalysisBlock, reviseStoredAnalysisBlock } from "@/lib/research-store";
import type { AnalysisBlockPatch } from "@/lib/analysis-block";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type Context = { params: Promise<{ id: string; blockId: string }> };

export async function PATCH(request: Request, context: Context) {
  const { id, blockId } = await context.params;
  const body = (await request.json()) as AnalysisBlockPatch & { revision?: number };
  if (!Number.isInteger(body.revision) || body.revision! < 1) {
    return NextResponse.json({ detail: "必须提供当前分析块修订号" }, { status: 422 });
  }
  const outcome = await reviseStoredAnalysisBlock(id, blockId, { title: body.title, userNote: body.userNote }, body.revision!);
  if (!outcome) return NextResponse.json({ detail: "研究或分析块不存在" }, { status: 404 });
  if (outcome.code === "revision_conflict") return NextResponse.json(outcome, { status: 409 });
  return NextResponse.json(outcome.block);
}

export async function DELETE(_: Request, context: Context) {
  const { id, blockId } = await context.params;
  const research = await removeStoredAnalysisBlock(id, blockId);
  return research
    ? NextResponse.json({ items: research.analysisBlocks })
    : NextResponse.json({ detail: "研究或分析块不存在" }, { status: 404 });
}
