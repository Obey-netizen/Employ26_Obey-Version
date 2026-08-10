import { NextResponse } from "next/server";
import { addSnapshot } from "@/lib/research-store";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type Context = { params: Promise<{ id: string }> };

export async function POST(request: Request, context: Context) {
  const { id } = await context.params;
  const body = (await request.json()) as { name?: string };
  const item = await addSnapshot(id, body.name ?? "");
  return item ? NextResponse.json(item, { status: 201 }) : NextResponse.json({ detail: "研究不存在" }, { status: 404 });
}
