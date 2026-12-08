"use client";

import { useActionState, useState } from "react";
import { createPost, type PostResult } from "@/lib/community-actions";
import {
  POST_CATEGORY_LABELS,
  POST_CATEGORY_DESCRIPTIONS,
  CATEGORIES_REQUIRING_REGION,
  CATEGORIES_REQUIRING_DEADLINE,
  POST_BODY_MAX_WORDS,
} from "@/lib/community-constants";
import type { PostCategory } from "@prisma/client";
import { withSubmitFallback } from "@/lib/submit-fallback";
import CommunityCoverField from "@/components/CommunityCoverField";

const CATEGORIES = Object.keys(POST_CATEGORY_LABELS) as PostCategory[];
const inputCls = "w-full bg-white border border-brand-green/20 rounded-lg px-4 py-2.5 text-brand-brown text-sm focus:outline-none focus:border-brand-green";

export default function NewPostForm() {
  const [open, setOpen] = useState(false);
  const [state, formAction, pending] = useActionState<PostResult | null, FormData>(
    withSubmitFallback<PostResult | null>(
      createPost,
      { error: "We couldn't reach the server to post this — check your connection and try again." },
      "community-post"
    ),
    null
  );
  const [category, setCategory] = useState<PostCategory | "">("");
  const [body, setBody] = useState("");
  const [title, setTitle] = useState("");
  const [region, setRegion] = useState("");
  const [expiresAt, setExpiresAt] = useState("");
  const [link, setLink] = useState("");
  const [coverImage, setCoverImage] = useState("");
  const [coverAlt, setCoverAlt] = useState("");
  const [coverProcessing, setCoverProcessing] = useState(false);

  // Reset the composer when a submission succeeds. Adjusted during render
  // (React's documented pattern for "reset state when a value changes")
  // rather than in a useEffect, which would cause an extra cascading render.
  const [handledState, setHandledState] = useState(state);
  if (state !== handledState) {
    setHandledState(state);
    if (state && "success" in state) {
      setOpen(false);
      setCategory("");
      setBody("");
      setTitle("");
      setRegion("");
      setExpiresAt("");
      setLink("");
      setCoverImage("");
      setCoverAlt("");
    }
  }

  const words = body.trim().split(/\s+/).filter(Boolean).length;
  const regionRequired = category !== "" && CATEGORIES_REQUIRING_REGION.includes(category);
  const deadlineRequired = category !== "" && CATEGORIES_REQUIRING_DEADLINE.includes(category);

  if (!open) {
    return (
      <div className="mb-5 flex flex-wrap items-center gap-3">
        <button
          type="button"
          onClick={() => setOpen(true)}
          className="rounded-full bg-brand-green px-5 py-2.5 text-sm font-semibold text-brand-cream transition-colors hover:bg-brand-green/90"
        >
          Create a post
        </button>
        {state && "success" in state && <p role="status" className="text-sm text-brand-green">Post submitted for review.</p>}
      </div>
    );
  }

  return (
    <form action={formAction} className="mb-6 max-w-3xl space-y-4 rounded-3xl border border-brand-green/15 bg-white p-5 sm:p-6">
      {state && "error" in state && (
        <p role="alert" className="text-sm text-red-600 bg-red-50 border border-red-200 rounded-lg px-4 py-2">{state.error}</p>
      )}
      <h2 className="font-heading text-2xl text-brand-green">Create a post</h2>
      <p className="text-sm text-brand-brown/75">
        Posts are reviewed by Aneesa Talks before they go live.
      </p>

      <div>
        <label htmlFor="community-category" className="block text-sm text-brand-brown/70 mb-1.5">Category *</label>
        <select
          id="community-category"
          name="category"
          required
          value={category}
          onChange={(e) => setCategory(e.target.value as PostCategory)}
          className={inputCls}
        >
          <option value="">Select…</option>
          {CATEGORIES.map((c) => (
            <option key={c} value={c}>{POST_CATEGORY_LABELS[c]}</option>
          ))}
        </select>
        {category && <p className="text-xs text-brand-brown/40 mt-1">{POST_CATEGORY_DESCRIPTIONS[category]}</p>}
      </div>

      <div>
        <label htmlFor="community-title" className="block text-sm text-brand-brown/70 mb-1.5">Title *</label>
        <input id="community-title" name="title" value={title} onChange={(e) => setTitle(e.target.value)} required maxLength={200} className={inputCls} />
      </div>

      <div>
        <label htmlFor="community-body" className="block text-sm text-brand-brown/70 mb-1.5">
          Details * <span className="text-brand-brown/40 font-normal">({words} / {POST_BODY_MAX_WORDS} words)</span>
        </label>
        <textarea
          id="community-body"
          name="body"
          required
          rows={4}
          value={body}
          onChange={(e) => setBody(e.target.value)}
          className={`${inputCls} resize-none`}
        />
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <label htmlFor="community-region" className="block text-sm text-brand-brown/70 mb-1.5">
            Region{regionRequired && <span className="text-red-500 ml-0.5">*</span>}
          </label>
          <input id="community-region" name="region" value={region} onChange={(e) => setRegion(e.target.value)} required={regionRequired} placeholder="e.g. Remote, Lahore, NYC" className={inputCls} />
        </div>
        <div>
          <label htmlFor="community-deadline" className="block text-sm text-brand-brown/70 mb-1.5">
            Duration / Deadline{deadlineRequired && <span className="text-red-500 ml-0.5">*</span>}
          </label>
          <input id="community-deadline" name="expiresAt" value={expiresAt} onChange={(e) => setExpiresAt(e.target.value)} type="date" required={deadlineRequired} className={inputCls} />
        </div>
      </div>

      <div>
        <label htmlFor="community-link" className="block text-sm text-brand-brown/70 mb-1.5">Attachment or project link</label>
        <input id="community-link" name="link" value={link} onChange={(e) => setLink(e.target.value)} type="url" placeholder="https://…" className={inputCls} />
      </div>

      <CommunityCoverField image={coverImage} alt={coverAlt} setImage={setCoverImage} setAlt={setCoverAlt}
        processing={coverProcessing} setProcessing={setCoverProcessing} submitting={pending} />
      {!coverImage && !coverProcessing && (
        <p className="text-sm text-brand-brown/75">Add a cover photo to submit your post.</p>
      )}

      <div className="flex flex-wrap gap-3 pt-1">
        <button
          type="submit"
          disabled={pending || coverProcessing || !coverImage}
          className="bg-brand-green hover:bg-brand-green/90 disabled:opacity-50 text-brand-cream font-semibold px-5 py-2.5 rounded-full transition-colors text-sm"
        >
          {pending ? "Submitting…" : "Submit for review"}
        </button>
        <button
          type="button"
          onClick={() => setOpen(false)}
          disabled={pending || coverProcessing}
          className="text-brand-brown/60 hover:text-brand-brown text-sm px-3"
        >
          Cancel
        </button>
      </div>
    </form>
  );
}
