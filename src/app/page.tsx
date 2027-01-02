import Tutorial from "@/components/Tutorial";
import { Artwork } from "./Artwork";
import Link from "next/link";
import Logo from "@/components/Logo";
import ApplicationPreview from "@/components/ApplicationPreview";
import Reveal from "@/components/Reveal";

import AccessComparison from "@/components/AccessComparison";
import { EXPERIENCE_TIERS } from "@/lib/experience-levels";
import { gateEnabled } from "@/lib/site-gate";
import { getDisplayPrices } from "@/lib/stripe";

// 10/02 round: "remove any information that is redundant to what has previously
// been articulated as you scroll" — each fact lives in exactly one place. Pricing
// and what each tier includes are covered once, in Free vs. Member Access below.
const HOW_IT_WORKS = [
  {
    title: "Apply to Join",
    body: [
      "Open to Pakistani creatives in film, music, fashion, art, and media, wherever you're based. The application takes 10–15 minutes and every one is reviewed individually. Creating a profile is free.",
    ],
  },
  {
    title: "Get Connected",
    body: [
      "Approved profiles join a searchable directory, so people can find Pakistani talent for jobs, commissions, and collaborations, instead of relying on personal networks.",
    ],
  },
  {
    title: "Collaborate and Create",
    body: [
      "Building a crew, hiring an editor, looking for a designer: search across disciplines to find the right fit. Members are also highlighted through ongoing features.",
    ],
  },
  {
    title: "Privacy & Security",
    body: [
      "Your email and phone number are never public, and members can't contact each other directly. Requests go through Aneesa Talks first, and you choose whether to respond.",
      "You can edit or remove your profile at any time. Credible reports of misconduct may result in removal.",
    ],
  },
];

// 08/24 feedback round: "hide all buttons for now, except Apply to Join" —
// the directory, contact-request, and profile pages aren't public yet, and
// several of them are also behind the pre-launch gate (see PRELAUNCH_ALLOWED
// in src/lib/site-gate.ts), so linking to them from the homepage just bounces
// visitors back to /enroll. Apply to Join is the one flow that's actually
// open. Flip any of these back to true — no other change needed — once the
// corresponding page is ready to be public.
const HOMEPAGE_CTAS = {
  applyToJoin: true,
  browseDirectory: false,
  submitRequest: false,
  };

export default async function Home() {
  const prices = await getDisplayPrices();

  return (
    <div className="bg-brand-green home">
      <section className="overflow-hidden text-brand-cream">
        <div className="mast">
          <div className="wings"><Artwork id={209} /><Artwork id={134} /></div>
          <div className="intro">
            <Logo className="hero-mark" />
            <h1 className="font-heading font-bold text-4xl sm:text-5xl leading-[1.05]">
              Built for Pakistani <span>creatives</span> to be discovered.
            </h1>
            <p className="mt-6 text-lg text-brand-cream/80 max-w-lg leading-relaxed">
              A curated database of Pakistani talent in film, music, and media —
              searchable, vetted, and built for sustainable global collaboration.
            </p>
            <div className="mt-6 flex flex-wrap justify-center gap-2">
              {HOMEPAGE_CTAS.browseDirectory && (
                <Link
                  href="/directory"
                  className="bg-brand-cream hover:bg-white text-brand-green font-semibold px-6 py-3 rounded-full transition-colors"
                >
                  Browse the Directory
                </Link>
              )}
              {HOMEPAGE_CTAS.applyToJoin && (
                <Link
                  href="/join"
                  className="border border-brand-cream/40 hover:border-brand-cream text-brand-cream font-semibold px-6 py-3 rounded-full transition-colors"
                >
                  Apply to Join
                </Link>
              )}
              <Tutorial />
              {HOMEPAGE_CTAS.applyToJoin && (
                <ApplicationPreview className="text-brand-cream/90 hover:text-brand-cream font-semibold px-4 py-3 underline underline-offset-4 decoration-brand-cream/40 hover:decoration-brand-cream transition-colors" />
              )}
            </div>
          </div>
          <div className="wings"><Artwork id={150} /><Artwork id={102} /></div>
        </div>
      </section>

      <section className="border-t border-brand-cream">
      <Reveal>
      <div className="max-w-6xl mx-auto px-4 sm:px-6 py-20">
        <h2 className="font-heading font-bold text-2xl text-brand-cream mb-10">How it works</h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
          {HOW_IT_WORKS.map(({ title, body }) => (
            <div
              key={title}
              className="bg-white rounded-xl p-6 shadow-sm"
            >
              <h3 className="font-bold text-black mb-3">{title}</h3>
              {body.map((paragraph) => (
                <p key={paragraph} className="text-black/70 text-sm leading-relaxed mb-3 last:mb-0">
                  {paragraph}
                </p>
              ))}
            </div>
          ))}
        </div>
      </div>
      </Reveal>
      </section>

      <div className="ribbon">
        {([159, 106, 130, 204, 210, 274] as const).map(id => <Artwork key={id} id={id} />)}
      </div>
      <section className="border-t border-brand-cream">
      <div className="bg-brand-mint/15">
      <Reveal>
        <div className="max-w-6xl mx-auto px-4 sm:px-6 py-20">
          {/* White, not black: this band sits on the green page background, where
              black is unreadable (client called it out twice — 08/03 and 08/08). */}
          <h2 className="font-heading font-bold text-2xl text-brand-cream mb-2">Five Experience Tiers</h2>
          <p className="text-brand-cream/80 mb-10 text-sm max-w-2xl">
            Members are categorized based on professional experience, project count, and achievements —
            here&apos;s how to identify your level:
          </p>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
            {EXPERIENCE_TIERS.map(({ name, years, projects, criteriaNote, criteria }) => (
              <div
                key={name}
                className="bg-white border border-brand-green/10 rounded-lg p-5 flex flex-col"
              >
                <p className="font-semibold text-sm text-black">{name}</p>
                <p className="text-black/60 text-xs mt-1 mb-3">{years} · {projects}</p>
                {criteriaNote && (
                  <p className="text-[11px] font-semibold uppercase tracking-wide text-black/60 mb-1.5">{criteriaNote}</p>
                )}
                <ul className="text-black/70 text-xs space-y-1.5 leading-snug">
                  {criteria.map((c) => (
                    <li key={c} className="flex gap-1.5">
                      <span className="shrink-0">•</span>
                      <span>{c}</span>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        </div>
      </Reveal>
      </div>
      </section>

      <section className="border-t border-brand-cream">
      <Reveal>
      <div className="max-w-6xl mx-auto px-4 sm:px-6 py-20">
        <h2 className="font-heading font-bold text-2xl text-brand-cream mb-2">The Work For Hire Card</h2>
        <p className="text-brand-cream/80 mb-8 text-sm max-w-2xl">
          Every profile has one. If you see it, that creative is open to working and collaborating:
          the thing to look for when you want to team up, rather than simply discover talent and
          work you resonate with.
        </p>
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 items-start">
          <div className="bg-brand-green border border-brand-cream/15 rounded-3xl p-7 text-brand-cream">
            <div className="flex items-center justify-center gap-3 mb-5">
              <span className="h-px flex-1 bg-brand-cream/30" />
              <span className="text-xs">☾</span>
              <h3 className="font-heading font-bold text-lg">Work For Hire</h3>
              <span className="text-xs">☾</span>
              <span className="h-px flex-1 bg-brand-cream/30" />
            </div>
            <dl className="space-y-4 text-sm">
              <div>
                <dt className="font-semibold mb-0.5">Rate structure</dt>
                <dd className="text-brand-cream/80">How they charge, and a range where they choose to share it</dd>
              </div>
              <div>
                <dt className="font-semibold mb-0.5">Open to working with</dt>
                <dd className="text-brand-cream/80">The experience levels they want to hear from</dd>
              </div>
              <div>
                <dt className="font-semibold mb-0.5">Role(s)</dt>
                <dd className="text-brand-cream/80">What they can do for your project</dd>
              </div>
              <div>
                <dt className="font-semibold mb-0.5">Travel</dt>
                <dd className="text-brand-cream/80">Whether they&apos;ll work on location or internationally</dd>
              </div>
            </dl>
          </div>
          <div className="bg-white rounded-xl p-6 shadow-sm">
            <h3 className="font-bold text-black mb-3">How to use it</h3>
            <ul className="text-black/70 text-sm leading-relaxed space-y-2">
              <li>Look for the card on a profile to know they&apos;re open to collaborating.</li>
              <li>
                Check <span className="font-semibold">Open to working with</span> before you reach
                out. Contact requests are only sent when your experience level matches.
              </li>
              <li>Submit a contact request and Aneesa Talks will make the introduction.</li>
            </ul>
          </div>
        </div>
      </div>
      </Reveal>
      </section>

      <section className="border-t border-brand-cream">
      <Reveal>
      <div className="max-w-6xl mx-auto px-4 sm:px-6 py-20">
        <h2 className="font-heading font-bold text-2xl text-brand-cream mb-2">Free vs. Member Access</h2>
        <p className="text-brand-cream/70 mb-8 text-sm max-w-2xl">
          Every creative is listed for free. {gateEnabled() ? "At launch, membership will cost" : "Membership costs"}{" "}
          {prices.monthly} USD/month or {prices.annual} USD/year
          and covers running the platform, reviewing applications, and handling requests so contact
          details stay private.
        </p>
        <AccessComparison />
      </div>
      </Reveal>
      </section>

      {HOMEPAGE_CTAS.submitRequest && (
        <section className="border-t border-brand-cream">
        <Reveal>
        <div className="max-w-6xl mx-auto px-4 sm:px-6 py-20">
          <div className="bg-white text-black rounded-2xl p-8 sm:p-12 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-6">
            <div>
              <h2 className="font-bold text-xl mb-2 text-black">
                Looking to hire Pakistani creative talent?
              </h2>
              <p className="text-black/70 text-sm max-w-lg">
                Browse creative profiles or post an opening for your next project.
              </p>
            </div>
            <Link
              href="/jobs"
              className="shrink-0 bg-brand-green hover:bg-brand-green/90 text-brand-cream font-semibold px-6 py-3 rounded-full transition-colors"
            >
              Explore Jobs
            </Link>
          </div>
      </div>
      </Reveal>
        </section>
      )}
    </div>
  );
}
