import type { Metadata } from "next";
import Link from "@/components/NavLink";
import { db } from "@/lib/db";
import { getDisplayPrices } from "@/lib/stripe";

export const metadata: Metadata = {
  title: "About",
  description: "A note from founder Aneesa Khan, the team behind the Pakistani Creative Collective, and answers to common questions.",
};

const TEAM = [
  { slug: "aneesa-khan", name: "Aneesa Khan", title: "Founder & CEO" },
  { slug: "maham-khurram", name: "Maham Khurram", title: "Executive Assistant" },
  { slug: "kysah-khokher", name: "Kysah Khokher", title: "Communications Coordinator" },
];

export default async function AboutPage() {
  const [prices, profiles] = await Promise.all([
    getDisplayPrices(),
    db.creative.findMany({
      where: { status: "APPROVED", slug: { in: TEAM.map((member) => member.slug) } },
      select: { slug: true, headshot: true },
    }),
  ]);
  const faqs = [
    {
      q: "Who can join the Pakistani Creative Collective?",
      a: "Pakistani creatives in film, music, fashion, art, and media, wherever you're based. Every application is reviewed individually.",
    },
    {
      q: "Does it cost anything to be listed?",
      a: "No. Creating a profile and being listed in the directory is free.",
    },
    {
      q: "What does membership include, and what does it cost?",
      a: `Members see full profiles, search with advanced filters, submit contact requests, and use the private Community Dashboard. Membership is ${prices.monthly}/month or ${prices.annual}/year, with discounts available through community partners.`,
    },
    {
      q: "How do I contact a creative?",
      a: "Members submit a contact request. It goes to Aneesa Talks first and is forwarded to the creative, who decides whether to respond. Email addresses and phone numbers are never public.",
    },
    {
      q: "What is the Work For Hire card?",
      a: "It appears on a profile when that creative is open to working and collaborating. It shows how they charge, who they're open to working with, their roles, and whether they travel.",
    },
    {
      q: "Why was my contact request not sent?",
      a: "Creatives choose which experience levels they're open to working with. A request is only sent when your level is one of them.",
    },
    {
      q: "How do I update or remove my profile?",
      a: "You can edit or remove your profile at any time from the My Profile tab in your account.",
    },
    {
      q: "Who do I contact for help?",
      a: "Use the Customer Support tab in your account, or email pcc@aneesatalks.com.",
    },
  ];

  return (
    <div className="mx-auto max-w-5xl space-y-12 px-4 py-10 sm:space-y-16 sm:px-6 sm:py-16">
      <article className="mx-auto max-w-3xl">
        <h1 className="font-heading text-4xl text-brand-green sm:text-5xl">A note from our founder</h1>
        <div className="mt-7 space-y-5 text-base leading-relaxed sm:text-lg sm:leading-relaxed">
          <p>
            Google “Pakistani creatives” or “Pakistanis in media” and you’ll see a lot of the same names.
            Riz Ahmed, Mahira Khan, Sharmeen Obaid-Chinoy, Kumail Nanjiani, Fawad Khan.
            They’ve paved the way for so many of us. But what about the rest of us who are still waiting for our big break?
          </p>
          <p>
            Why do we have to wait for something we make to go viral for someone to notice our work?
          </p>
          <p>
            It was only when I took my second short film, <em>Criteria Kya Hai?</em>, on the festival
            circuit that I realized just how far the Pakistani creative community stretches.
            The film screened at more than ten festivals around the world and has since had over
            22,000 views on YouTube. I’d talk to people after screenings and then find myself
            having those same conversations in the comments online.
          </p>
          <p>
            There were so many of us. How was it still so hard to find each other?
          </p>
          <p>
            Our industry can be incredibly cliquey. When you’re starting out, it’s daunting enough
            to reach out to someone you admire, let alone ask them to work with you. You have no
            idea if they’re even open to it. I know how discouraging that can be when you’re
            trying to get a project off the ground.
          </p>
          <p>
            That’s why I started the Pakistani Creative Collective. I wanted a place where you
            could find someone through their work and know, just by seeing them in the directory,
            that they’re open to connecting. I wanted to see the full range of what we create,
            including the work of people whose names you don’t know to Google yet.
          </p>
          <p>
            If the Pakistani Creative Collective feels exclusionary to you, that’s how we’ve always felt.
            We deserve a place for us.
          </p>
        </div>
        <footer className="mt-7 border-l-2 border-brand-mint pl-4 text-brand-green">
          <p className="font-heading text-2xl">Aneesa Khan</p>
          <p className="text-sm">Founder &amp; CEO, Pakistani Creative Collective</p>
        </footer>
      </article>

      <section aria-labelledby="team">
        <h2 id="team" className="mb-5 font-heading text-3xl text-brand-green">Our Team</h2>
        <div className="grid gap-4 md:grid-cols-3">
          {TEAM.map(({ slug, name, title }) => {
            const profile = profiles.find((person) => person.slug === slug);
            const style = "flex items-center gap-4 rounded-3xl bg-brand-mint/30 p-5 text-brand-green md:flex-col md:py-7 md:text-center";
            const card = (
              <>
                {profile?.headshot ? (
                  // Directory headshots are stored as inline data URLs.
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={profile.headshot} alt="" className="size-20 shrink-0 rounded-full object-cover md:size-32" />
                ) : (
                  <span aria-hidden className="grid size-20 shrink-0 place-items-center rounded-full bg-brand-mint font-heading text-2xl md:size-32">
                    {name.split(" ").map((part) => part[0]).join("")}
                  </span>
                )}
                <div>
                  <h3 className="font-heading text-xl sm:text-2xl">{name}</h3>
                  <p className="mt-1 text-sm">{title}</p>
                  {profile && <span className="mt-3 inline-block text-sm font-semibold underline underline-offset-4">View profile →</span>}
                </div>
              </>
            );
            return profile ? (
              <Link key={slug} href={`/directory/${slug}`} className={`${style} transition-colors hover:bg-brand-mint/50 focus-visible:outline-2 focus-visible:outline-offset-4`}>
                {card}
              </Link>
            ) : (
              <div key={slug} className={style}>{card}</div>
            );
          })}
        </div>
      </section>

      <section aria-labelledby="faqs" className="mx-auto max-w-3xl">
        <h2 id="faqs" className="mb-5 font-heading text-3xl text-brand-green">Frequently asked questions</h2>
        <div className="space-y-3 mb-5">
          {faqs.map(({ q, a }) => (
            <details key={q} className="group bg-white border border-brand-green/10 rounded-2xl px-5 py-4">
              <summary className="cursor-pointer font-semibold text-brand-green list-none flex justify-between gap-4">
                {q}
                <span className="text-brand-green/50 group-open:rotate-45 transition-transform">+</span>
              </summary>
              <p className="text-sm text-brand-brown/80 leading-relaxed mt-3">{a}</p>
            </details>
          ))}
        </div>

        <p className="text-sm text-brand-brown/60">
          Questions? <Link href="/account?tab=support" className="underline text-brand-green">Contact support</Link>.
        </p>
      </section>
    </div>
  );
}
