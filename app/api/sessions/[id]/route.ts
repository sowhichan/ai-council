import { loadSession, sessionJson } from "@/lib/http";
import { deleteSession } from "@/lib/sessionStore";
import { connection } from "next/server";


export async function GET(_req: Request, ctx: { params: Promise<{ id: string }> }) {
  await connection();
  const { id } = await ctx.params;
  const s = loadSession(id);
  if (s instanceof Response) return s;
  return sessionJson(s);
}

/** 새 고민 시작 시 메모리에서 세션(출생 정보 포함)을 즉시 삭제한다. */
export async function DELETE(_req: Request, ctx: { params: Promise<{ id: string }> }) {
  const { id } = await ctx.params;
  deleteSession(id);
  return new Response(null, { status: 204 });
}
