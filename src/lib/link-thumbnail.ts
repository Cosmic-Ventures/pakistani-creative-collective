/**
 * Automatic preview image for a work-sample link.
 *
 * YouTube is a fixed URL pattern; Vimeo needs its public oEmbed endpoint; anything
 * else falls back to the page's own og:image. Every lookup has a short timeout and
 * is cached for a day by Next's fetch cache, and any failure returns undefined so a
 * slow or blocked site just means a card without a picture, never a broken page.
 */
const TIMEOUT_MS = 5000;
const DAY = 60 * 60 * 24;

/** Links are member-typed, so never let the server be pointed at itself or its network. */
function isPublicWebUrl(url: string): boolean {
  try {
    const u = new URL(url);
    if (u.protocol !== "https:" && u.protocol !== "http:") return false;
    const h = u.hostname.toLowerCase();
    if (h === "localhost" || h.endsWith(".local") || h.endsWith(".internal") || !h.includes(".")) return false;
    // Bare IPs (v4 or v6) are never a real portfolio site.
    return !/^[\d.]+$/.test(h) && !h.includes(":");
  } catch {
    return false;
  }
}

async function get(url: string, init?: RequestInit): Promise<Response | null> {
  if (!isPublicWebUrl(url)) return null;
  try {
    const res = await fetch(url, {
      ...init,
      signal: AbortSignal.timeout(TIMEOUT_MS),
      next: { revalidate: DAY },
    });
    return res.ok ? res : null;
  } catch {
    return null;
  }
}

function youTubeThumbnail(link: string): string | undefined {
  const m = link.match(/(?:youtube\.com\/(?:watch\?(?:.*&)?v=|embed\/|shorts\/)|youtu\.be\/)([\w-]{11})/);
  return m ? `https://img.youtube.com/vi/${m[1]}/hqdefault.jpg` : undefined;
}

async function vimeoThumbnail(link: string): Promise<string | undefined> {
  const res = await get(`https://vimeo.com/api/oembed.json?url=${encodeURIComponent(link)}&width=640`);
  const data = (await res?.json().catch(() => null)) as { thumbnail_url?: string } | null;
  const src = data?.thumbnail_url;
  return src && isPublicWebUrl(src) && src.startsWith("https:") ? src : undefined;
}

async function ogImage(link: string): Promise<string | undefined> {
  const res = await get(link, { headers: { "user-agent": "Mozilla/5.0 (compatible; PCCBot/1.0)" } });
  if (!res || !(res.headers.get("content-type") ?? "").includes("html")) return undefined;
  const html = (await res.text()).slice(0, 200_000);
  for (const [tag] of html.matchAll(/<meta\s[^>]*>/gi)) {
    if (!/(?:property|name)\s*=\s*["'](?:og:image(?::(?:url|secure_url))?|twitter:image(?::src)?)["']/i.test(tag)) continue;
    const src = tag.match(/\bcontent\s*=\s*["']([^"']+)["']/i)?.[1]?.trim();
    if (!src) continue;
    try {
      const abs = new URL(src.replace(/&amp;|&#38;/g, "&"), res.url || link);
      if (abs.protocol === "http:") abs.protocol = "https:";
      if (abs.protocol === "https:" && isPublicWebUrl(abs.href)) return abs.href;
    } catch {
      continue;
    }
  }
  return undefined;
}

export async function linkThumbnail(link: string | undefined): Promise<string | undefined> {
  if (!link) return undefined;
  if (!isPublicWebUrl(link)) return undefined;
  if (/\.(?:png|webp|jpe?g|avif)(?:[?#]|$)/i.test(link) && link.startsWith("https:")) return link;
  const yt = youTubeThumbnail(link);
  if (yt) return yt;
  try {
    const host = new URL(link).hostname.replace(/^www\./, "");
    if (host === "vimeo.com" || host === "player.vimeo.com") {
      const url = new URL(link);
      // Keep unlisted tokens, but drop tracking parameters that break oEmbed.
      const id = url.pathname.match(/^\/(?:video\/)?(\d+)\/?$/)?.[1];
      const canonical = id && !url.searchParams.has("h") ? `https://vimeo.com/${id}` : link;
      return (await vimeoThumbnail(canonical)) ?? await ogImage(link);
    }
    return await ogImage(link);
  } catch {
    // The response body may fail even after fetch returned a successful status.
    return undefined;
  }
}
