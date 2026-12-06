"use client";

import { useActionState, useEffect, useId, useRef, useState, useTransition } from "react";
import Link from "next/link";
import Image from "next/image";
import { toggleReaction, addComment, reportComment, type CommentResult } from "@/lib/community-actions";
import { togglePostBookmark } from "@/lib/bookmark-actions";
import { POST_CATEGORY_LABELS, REACTION_LABELS, REACTION_EMOJI, COMMENT_MAX_WORDS } from "@/lib/community-constants";
import type { PostCategory, ReactionType } from "@prisma/client";
import { communityCoverUrl, type CommunityCover } from "@/lib/community-cover";

const REACTION_TYPES = Object.keys(REACTION_LABELS) as ReactionType[];

type CommentT = {
  id: string;
  body: string;
  createdAt: Date;
  creative: { firstName: string; lastName: string; roles: string[]; slug: string };
};

type PostT = {
  id: string;
  cover?: CommunityCover;
  category: PostCategory;
  title: string;
  body: string;
  region: string | null;
  expiresAt: Date | null;
  link: string | null;
  createdAt: Date;
  creative: { firstName: string; lastName: string; roles: string[]; slug: string };
  reactions: { creativeId: string; type: ReactionType }[];
  comments: CommentT[];
};

function formatDate(d: Date) {
  return new Date(d).toLocaleDateString(undefined, { month: "short", day: "numeric", year: "numeric" });
}

export default function CommunityFeed({
  posts, myCreativeId, bookmarkedPostIds = [],
}: { posts: PostT[]; myCreativeId: string | null; bookmarkedPostIds?: string[] }) {
  const [activePostId, setActivePostId] = useState<string | null>(null);
  const [revealedPostId, setRevealedPostId] = useState<string | null>(null);
  const activePost = posts.find(({ id }) => id === activePostId);

  if (posts.length === 0) {
    return <p className="py-16 text-center text-brand-brown/70">No posts yet. Be the first to share something.</p>;
  }

  return (
    <>
      <ul aria-label="Community posts" className="columns-1 gap-5 sm:columns-2 lg:columns-3">
        {posts.map((post, index) => (
          <li key={post.id} className="mb-5 break-inside-avoid">
            <PostTile
              post={post}
              eager={index < 2}
              revealed={revealedPostId === post.id}
              reveal={() => setRevealedPostId(post.id)}
              open={() => {
                setRevealedPostId(null);
                setActivePostId(post.id);
              }}
            />
          </li>
        ))}
      </ul>
      {activePost && (
        <PostDialog
          key={activePost.id}
          post={activePost}
          myCreativeId={myCreativeId}
          initiallyBookmarked={bookmarkedPostIds.includes(activePost.id)}
          close={() => setActivePostId(null)}
        />
      )}
    </>
  );
}

function PostTile({
  post, eager, revealed, reveal, open,
}: { post: PostT; eager: boolean; revealed: boolean; reveal: () => void; open: () => void }) {
  const pointerType = useRef("");
  const descriptionId = useId();
  const category = POST_CATEGORY_LABELS[post.category];

  if (!post.cover) {
    return (
      <button type="button" aria-haspopup="dialog" aria-label={`Open post: ${post.title}`} onClick={open}
        className="block w-full space-y-2 rounded-3xl border border-brand-green/15 bg-white p-5 text-left text-brand-green transition-colors hover:border-brand-green/50 [overflow-wrap:anywhere]">
        <span className="inline-block rounded-full bg-brand-mint/45 px-3 py-1 text-xs font-semibold">{category}</span>
        <span className="block font-heading text-2xl leading-tight">{post.title}</span>
        <span className="line-clamp-3 whitespace-pre-line text-sm leading-relaxed text-brand-brown/85">{post.body}</span>
        <span className="block text-xs text-brand-brown/75">{post.creative.firstName} {post.creative.lastName}</span>
      </button>
    );
  }

  return (
    <>
      {post.cover.alt && <span id={descriptionId} className="sr-only">{post.cover.alt}</span>}
      <button type="button" aria-label={`Open post: ${post.title}`} aria-describedby={post.cover.alt ? descriptionId : undefined}
        aria-haspopup="dialog"
        onPointerDown={(event) => { pointerType.current = event.pointerType; }}
        onClick={(event) => {
          // Enter, Space and assistive technology can open a card without a preview tap.
          const tap = event.detail > 0 && (pointerType.current === "touch" || pointerType.current === "pen");
          if (tap && !revealed) reveal();
          else open();
        }}
        style={{ aspectRatio: `${post.cover.width} / ${post.cover.height}` }}
        className="group relative block min-h-40 w-full max-h-[26rem] overflow-hidden rounded-3xl bg-brand-green/10 text-left focus-visible:outline-2 focus-visible:outline-offset-3 focus-visible:outline-brand-green">
        <Image src={communityCoverUrl(post.id)} fill unoptimized alt="" loading={eager ? "eager" : "lazy"}
          sizes="(min-width: 1024px) 33vw, (min-width: 640px) 50vw, 100vw" className="object-cover" />
        <span aria-hidden="true" data-community-overlay
          className={`absolute inset-0 flex items-end bg-gradient-to-t from-black/95 via-black/65 to-black/10 px-4 py-4 text-brand-cream transition-opacity motion-reduce:transition-none sm:px-5 ${revealed ? "opacity-100" : "opacity-0 group-hover:opacity-100 group-focus-visible:opacity-100"}`}>
          <span className="block w-full space-y-1.5 [overflow-wrap:anywhere]">
            <span className="block text-xs font-semibold text-brand-mint">{category}</span>
            <span className="line-clamp-2 font-heading text-xl leading-tight sm:text-2xl">{post.title}</span>
            <span className="line-clamp-2 whitespace-pre-line text-sm leading-relaxed">{post.body}</span>
            <span className="block pt-1 text-xs font-semibold text-brand-mint">{revealed ? "Tap again to read" : "Read post →"}</span>
          </span>
        </span>
      </button>
    </>
  );
}

function PostDialog({
  post, myCreativeId, initiallyBookmarked, close,
}: { post: PostT; myCreativeId: string | null; initiallyBookmarked: boolean; close: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const titleId = useId();

  useEffect(() => {
    const element = dialog.current;
    if (element && !element.open) element.showModal();
  }, []);

  return (
    <dialog ref={dialog} aria-labelledby={titleId} onClose={close}
      onClick={(event) => { if (event.target === event.currentTarget) event.currentTarget.close(); }}
      className="m-auto max-h-[calc(100dvh-2rem)] w-[calc(100%-2rem)] max-w-2xl overflow-y-auto overscroll-contain rounded-3xl border border-brand-green/15 bg-white p-0 text-brand-brown shadow-2xl backdrop:bg-brand-brown/70">
      <div className="sticky top-0 z-10 flex justify-end border-b border-brand-green/10 bg-white px-4 py-2 sm:px-6">
        <button type="button" onClick={() => dialog.current?.close()}
          className="rounded-full border border-brand-green/20 px-3 py-1.5 text-sm font-semibold text-brand-green hover:bg-brand-mint/25">
          Close post
        </button>
      </div>
      <PostContent post={post} titleId={titleId} myCreativeId={myCreativeId} initiallyBookmarked={initiallyBookmarked} />
    </dialog>
  );
}

function PostContent({
  post, titleId, myCreativeId, initiallyBookmarked,
}: { post: PostT; titleId: string; myCreativeId: string | null; initiallyBookmarked: boolean }) {
  const [isPending, startTransition] = useTransition();
  const [showComments, setShowComments] = useState(false);
  const [bookmarked, setBookmarked] = useState(initiallyBookmarked);
  const [bookmarkPending, startBookmarkTransition] = useTransition();
  const myReaction = myCreativeId ? post.reactions.find((r) => r.creativeId === myCreativeId)?.type : undefined;

  function toggleBookmark() {
    setBookmarked((b) => !b);
    startBookmarkTransition(() => {
      togglePostBookmark(post.id);
    });
  }

  const counts = REACTION_TYPES.reduce<Record<ReactionType, number>>((acc, t) => {
    acc[t] = post.reactions.filter((r) => r.type === t).length;
    return acc;
  }, {} as Record<ReactionType, number>);

  function react(type: ReactionType) {
    if (!myCreativeId) return;
    startTransition(() => {
      toggleReaction(post.id, type);
    });
  }

  return (
    <div className="p-5 sm:p-7 [overflow-wrap:anywhere]">
      <div className="mb-2 flex flex-wrap items-center justify-between gap-x-2 gap-y-1">
        <span className="text-[11px] uppercase font-semibold bg-brand-mint/30 border border-brand-mint text-brand-green px-2.5 py-1 rounded-full">
          {POST_CATEGORY_LABELS[post.category]}
        </span>
        <div className="flex items-center gap-2 shrink-0">
          <span className="text-xs text-brand-brown/70">{formatDate(post.createdAt)}</span>
          <button
            onClick={toggleBookmark}
            disabled={bookmarkPending}
            aria-label={bookmarked ? "Remove bookmark" : "Bookmark this post"}
            title={bookmarked ? "Remove bookmark" : "Bookmark this post"}
            className={`text-sm transition-colors ${bookmarked ? "text-brand-green" : "text-brand-brown/25 hover:text-brand-brown/50"}`}
          >
            {bookmarked ? "★" : "☆"}
          </button>
        </div>
      </div>

      <h2 id={titleId} className="mb-1 font-heading text-3xl leading-tight text-brand-green">{post.title}</h2>
      <p className="mb-3 text-xs text-brand-brown/75">
        <Link
          href={`/directory/${post.creative.slug}`}
          target="_blank"
          rel="noopener noreferrer"
          className="hover:underline"
        >
          {post.creative.firstName} {post.creative.lastName}
        </Link>
        {post.creative.roles.length > 0 && ` · ${post.creative.roles[0]}`}
      </p>

      <p className="text-sm text-brand-brown/80 leading-relaxed whitespace-pre-wrap mb-3">{post.body}</p>

      {(post.region || post.expiresAt) && (
        <p className="mb-3 text-xs text-brand-brown/75">
          {post.region && <span>{post.region}</span>}
          {post.region && post.expiresAt && <span> · </span>}
          {post.expiresAt && <span>Through {formatDate(post.expiresAt)}</span>}
        </p>
      )}

      {post.link && (
        <a
          href={post.link}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-block text-sm text-brand-green underline underline-offset-2 hover:no-underline mb-3"
        >
          View link →
        </a>
      )}

      <div className="flex flex-wrap items-center gap-1.5 mt-3 pt-3 border-t border-brand-green/10">
        {REACTION_TYPES.map((type) => (
          <button
            key={type}
            disabled={!myCreativeId || isPending}
            onClick={() => react(type)}
            title={REACTION_LABELS[type]}
            aria-label={REACTION_LABELS[type]}
            aria-pressed={myReaction === type}
            className={`text-xs px-2.5 py-1 rounded-full border transition-colors disabled:opacity-50 disabled:cursor-not-allowed ${
              myReaction === type
                ? "bg-brand-green text-brand-cream border-brand-green"
                : "bg-white text-brand-brown/70 border-brand-green/20 hover:border-brand-green/50"
            }`}
          >
            {REACTION_EMOJI[type]} {counts[type] > 0 && counts[type]}
          </button>
        ))}
        <button
          onClick={() => setShowComments((s) => !s)}
          aria-expanded={showComments}
          className="text-xs px-2.5 py-1 rounded-full border border-brand-green/20 text-brand-brown/70 hover:border-brand-green/50 transition-colors ml-auto"
        >
          {post.comments.length} comment{post.comments.length !== 1 ? "s" : ""}
        </button>
      </div>

      {showComments && (
        <div className="mt-4 pt-4 border-t border-brand-green/10 space-y-3">
          {post.comments.map((c) => (
            <CommentRow key={c.id} comment={c} canReport={!!myCreativeId} />
          ))}
          {myCreativeId ? (
            <CommentForm postId={post.id} />
          ) : (
            <p className="text-xs text-brand-brown/40">Only linked members can comment.</p>
          )}
        </div>
      )}
    </div>
  );
}

function CommentRow({ comment, canReport }: { comment: CommentT; canReport: boolean }) {
  const [isPending, startTransition] = useTransition();
  const [reported, setReported] = useState(false);

  return (
    <div className="flex items-start justify-between gap-2 text-sm">
      <div>
        <span className="text-brand-brown/50 text-xs">
          <Link
            href={`/directory/${comment.creative.slug}`}
            target="_blank"
            rel="noopener noreferrer"
            className="hover:underline"
          >
            {comment.creative.firstName} {comment.creative.lastName}
          </Link>
          {comment.creative.roles.length > 0 && ` · ${comment.creative.roles[0]}`}
        </span>
        <p className="text-brand-brown/80">{comment.body}</p>
      </div>
      {canReport && !reported && (
        <button
          disabled={isPending}
          onClick={() => startTransition(async () => { await reportComment(comment.id); setReported(true); })}
          className="text-[11px] text-brand-brown/30 hover:text-red-500 transition-colors shrink-0"
        >
          Report
        </button>
      )}
      {reported && <span className="text-[11px] text-brand-brown/30 shrink-0">Reported</span>}
    </div>
  );
}

function CommentForm({ postId }: { postId: string }) {
  const action = addComment.bind(null, postId);
  const [state, formAction, pending] = useActionState<CommentResult | null, FormData>(action, null);
  const [body, setBody] = useState("");

  // See NewPostForm.tsx for why this is adjusted during render rather than in a useEffect.
  const [handledState, setHandledState] = useState(state);
  if (state !== handledState) {
    setHandledState(state);
    if (state && "success" in state) setBody("");
  }

  return (
    <form action={formAction} className="flex flex-col gap-2">
      {state && "error" in state && <p className="text-xs text-red-600">{state.error}</p>}
      <textarea
        name="body"
        required
        rows={2}
        value={body}
        onChange={(e) => setBody(e.target.value)}
        placeholder="Add a comment…"
        className="w-full bg-brand-green/5 border border-brand-green/15 rounded-lg px-3 py-2 text-sm text-brand-brown focus:outline-none focus:border-brand-green resize-none"
      />
      <div className="flex items-center justify-between">
        <span className="text-[11px] text-brand-brown/40">
          {body.trim().split(/\s+/).filter(Boolean).length} / {COMMENT_MAX_WORDS} words
        </span>
        <button
          type="submit"
          disabled={pending}
          className="text-xs bg-brand-green hover:bg-brand-green/90 disabled:opacity-50 text-brand-cream font-semibold px-4 py-1.5 rounded-full transition-colors"
        >
          {pending ? "Posting…" : "Comment"}
        </button>
      </div>
    </form>
  );
}
