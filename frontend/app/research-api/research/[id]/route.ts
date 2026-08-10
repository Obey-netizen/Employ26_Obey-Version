import { NextResponse } from "next/server";
import { getResearch, updateResearch } from "@/lib/research-store";
import type { Research } from "@/lib/research";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type Context = { params: Promise<{ id: string }> };

export async function GET(_: Request, context: Context) {
  const { id } = await context.params;
  const item = await getResearch(id);
  return item
    ? NextResponse.json(item, { headers: { "Cache-Control": "no-store" } })
    : NextResponse.json({ detail: "研究不存在" }, { status: 404 });
}

export async function PATCH(request: Request, context: Context) {
  const { id } = await context.params;
  const patch = (await request.json()) as Partial<Research>;
  const item = await updateResearch(id, patch);
  return item ? NextResponse.json(item) : NextResponse.json({ detail: "研究不存在" }, { status: 404 });
}
