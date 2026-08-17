import { NextResponse } from "next/server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type Context = { params: Promise<{ id: string; blockId: string }> };

export async function PATCH(request: Request, context: Context) {
  const { id, blockId } = await context.params;
  return NextResponse.redirect(
    new URL(`/api/research/${encodeURIComponent(id)}/blocks/${encodeURIComponent(blockId)}`, request.url),
    307,
  );
}

export async function DELETE(request: Request, context: Context) {
  const { id, blockId } = await context.params;
  return NextResponse.redirect(
    new URL(`/api/research/${encodeURIComponent(id)}/blocks/${encodeURIComponent(blockId)}`, request.url),
    307,
  );
}
