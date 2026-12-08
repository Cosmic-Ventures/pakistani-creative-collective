import { db } from "@/lib/db";
import { isMissingSchemaError } from "@/lib/db-availability";
import { getSession } from "@/lib/session";

export async function GET(_request: Request, context: RouteContext<"/api/community/posts/[id]/cover">) {
  const headers = { "Cache-Control": "private, no-store" };
  const unavailable = () => new Response(null, { status: 404, headers });
  const session = await getSession();
  if (!session || (session.role !== "PAID" && session.role !== "ADMIN")) return unavailable();

  const { id } = await context.params;
  const cover = await db.postCover.findFirst({
    where: {
      postId: id,
      post: session.role === "ADMIN" ? undefined : {
        status: "APPROVED",
        OR: [{ expiresAt: null }, { expiresAt: { gt: new Date() } }],
      },
    },
    select: { contents: true },
  }).catch((error: unknown) => {
    if (isMissingSchemaError(error)) return null;
    throw error;
  });
  if (!cover) return unavailable();

  return new Response(cover.contents, {
    headers: { ...headers, "Content-Type": "image/jpeg", "X-Content-Type-Options": "nosniff" },
  });
}
