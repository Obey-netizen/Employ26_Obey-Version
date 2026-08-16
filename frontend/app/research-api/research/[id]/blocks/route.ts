import { NextResponse } from "next/server";
import { getResearch } from "@/lib/research-store";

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
  void request;
  void context;
  return NextResponse.json(
    { detail: "分析块写入等待服务端冻结来源接入，当前不接受浏览器提交的结果" },
    { status: 503 },
  );
}
