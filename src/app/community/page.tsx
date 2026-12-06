import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { db } from "@/lib/db";
import { getCommunityCovers } from "@/lib/community-cover-data";
import { getSession } from "@/lib/session";
import CommunityFeed from "@/components/CommunityFeed";
import NewPostForm from "@/components/NewPostForm";

export const metadata: Metadata = { title: "Community" };
export const dynamic = "force-dynamic";

export default async function CommunityPage() {
  const session = await getSession();
  if (!session) redirect("/auth/signin");
  if (session.role === "UNPAID") redirect("/subscribe");

  const myCreative = await db.creative.findFirst({ where: { userId: session.userId } });

  const myBookmarks = await db.bookmark.findMany({
    where: { userId: session.userId, type: "POST" },
    select: { postId: true },
  });
  const bookmarkedPostIds = myBookmarks.map((b) => b.postId).filter((id): id is string => !!id);

  const posts = await db.post.findMany({
    where: {
      status: "APPROVED",
      OR: [{ expiresAt: null }, { expiresAt: { gt: new Date() } }],
    },
    orderBy: { createdAt: "desc" },
    include: {
      creative: { select: { firstName: true, lastName: true, roles: true, slug: true } },
      reactions: { select: { creativeId: true, type: true } },
      comments: {
        where: { isRemoved: false },
        orderBy: { createdAt: "asc" },
        include: { creative: { select: { firstName: true, lastName: true, roles: true, slug: true } } },
      },
    },
  });

  const covers = await getCommunityCovers(posts.map((post) => post.id));

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 sm:py-12">
      <header className="mb-5 rounded-3xl bg-brand-green px-6 py-7 text-brand-cream sm:px-8 sm:py-9">
        <h1 className="font-heading text-4xl sm:text-5xl">Community Dashboard</h1>
        <p className="mt-2 max-w-2xl text-brand-cream/90">
          See what PCC members are making and find collaborators, funding opportunities and available talent.
        </p>
        <p className="mt-3 text-sm text-brand-mint">
          Show our collective creativity with cover art that reflects your post and artistic eye, such as an event poster, artwork, or a relevant photo.
        </p>
      </header>

      {myCreative ? (
        <NewPostForm />
      ) : (
        <p className="mb-5 rounded-2xl border border-brand-mint/60 bg-brand-mint/15 px-5 py-4 text-sm text-brand-brown/85">
          Posting is available to listed creatives with a linked account. Contact Aneesa Talks to link your profile
          if you&apos;re a member of the database.
        </p>
      )}

      <CommunityFeed
        posts={posts.map((post) => ({ ...post, cover: covers.get(post.id) }))}
        myCreativeId={myCreative?.id ?? null}
        bookmarkedPostIds={bookmarkedPostIds}
      />
    </div>
  );
}
