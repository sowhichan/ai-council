import { loadSession, sessionJson } from "@/lib/http";
import { resumeSession } from "@/lib/sessionStore";


export async function POST(_req: Request, ctx: { params: Promise<{ id: string }> }) {
  const { id } = await ctx.params;
  const s = loadSession(id);
  if (s instanceof Response) return s;
  resumeSession(s);
  return sessionJson(s);
}
