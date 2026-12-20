import Link from "next/link";

export type HireProfile = { slug: string; firstName: string; lastName: string; headshot: string | null; roles: string[] };

function shuffleProfiles(profiles: HireProfile[]) {
  const shuffled = [...profiles];
  for (let i = shuffled.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
  }
  return shuffled;
}

export default function HireTalentCarousel({ profiles }: { profiles: HireProfile[] }) {
  if (!profiles.length) return null;
  const shuffledProfiles = shuffleProfiles(profiles);
  const items = [...shuffledProfiles, ...shuffledProfiles];
  // Keep the track near 70px/second so every portrait stays on screen long
  // enough to load and be seen, even as the directory grows.
  const animationDuration = Math.max(55, profiles.length * 3.2);
  return <section className="mb-14 overflow-hidden" aria-label="Featured creative profiles">
    <div className="flex items-end justify-between gap-4 mb-4">
      <div><p className="text-xs uppercase tracking-[0.2em] text-brand-green/60">Meet the Collective</p><h2 className="font-heading font-bold text-2xl text-brand-green mt-1">Find your collaborators</h2></div>
      <Link href="/directory" className="text-sm text-brand-green underline underline-offset-4">View full directory&nbsp;→</Link>
    </div>
    <div className="group relative overflow-hidden [mask-image:linear-gradient(to_right,transparent,black_4%,black_96%,transparent)]">
      <div style={{ animationDuration: `${animationDuration}s` }} className="flex w-max animate-[pcc-marquee_55s_linear_infinite] gap-4 py-2 group-hover:[animation-play-state:paused] motion-reduce:animate-none">
        {items.map((profile, i) => {
          const name = `${profile.firstName} ${profile.lastName}`;
          return <Link key={`${profile.slug}-${i}`} href={`/directory/${profile.slug}`} aria-hidden={i >= profiles.length} tabIndex={i >= profiles.length ? -1 : undefined}
            className="w-52 shrink-0 overflow-hidden rounded-2xl border border-brand-green/10 bg-white shadow-sm transition-transform hover:-translate-y-1 hover:shadow-lg">
            {profile.headshot ? <>
              {/* Headshots are stored as resized data URLs, matching the directory's native-image rendering. */}
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={profile.headshot} loading={i >= shuffledProfiles.length ? "lazy" : "eager"} decoding="async" alt={name} className="aspect-[4/3] w-full object-cover" />
            </> :
              <div className="aspect-[4/3] bg-brand-mint/35 flex items-center justify-center font-heading text-4xl text-brand-green">{profile.firstName.slice(0,1)}{profile.lastName.slice(0,1)}</div>}
            <div className="p-3.5"><h3 className="font-semibold leading-tight text-brand-brown">{name}</h3><p className="mt-1.5 line-clamp-2 min-h-9 text-xs leading-relaxed text-brand-brown/60">{profile.roles.join(" · ") || "Pakistani creative"}</p><span className="mt-2 inline-block text-xs font-semibold text-brand-green underline underline-offset-2">View profile →</span></div>
          </Link>;
        })}
      </div>
    </div>
    <style>{`@keyframes pcc-marquee { from { transform: translateX(0) } to { transform: translateX(-50%) } }`}</style>
  </section>;
}
