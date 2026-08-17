import { NextResponse } from "next/server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type Context = { params: Promise<{ id: string }> };

export async function GET(_: Request, context: Context) {
  const { id } = await context.params;
  return NextResponse.redirect(new URL(`/api/research/${encodeURIComponent(id)}/blocks`, _.url), 307);
}

export async function POST(request: Request, context: Context) {
  const { id } = await context.params;
  return NextResponse.redirect(new URL(`/api/research/${encodeURIComponent(id)}/blocks`, request.url), 307);
}
