import type { Metadata } from "next";
import Link from "@/components/NavLink";
import { getSession } from "@/lib/session";
import { canBrowseSite } from "@/lib/site-gate";
import { db } from "@/lib/db";
import { trialActive } from "@/lib/trial-access";
import FAQs from "./FAQs";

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
  const [session, profiles] = await Promise.all([
    getSession(),
    db.creative.findMany({
      where: { status: "APPROVED", slug: { in: TEAM.map((member) => member.slug) } },
      select: { slug: true, headshot: true },
    }),
  ]);
  const canBrowse = canBrowseSite(session);
  const preview = trialActive();

  const portrait = profiles.find(({ slug }) => slug === "aneesa-khan")?.headshot;

  return (
    <div className="play-about mx-auto max-w-6xl space-y-12 px-4 py-10 sm:space-y-16 sm:px-6 sm:py-16">
      {preview && (
        <section aria-labelledby="preview-status" className="rounded-3xl bg-brand-green p-6 font-bold text-white sm:p-8">
          <h2 id="preview-status" className="font-heading text-2xl text-brand-mint sm:text-3xl">
            Applications are open. The directory is in private preview.
          </h2>
          <p className="mt-4 leading-relaxed">
            Anyone can register and apply to join PCC for free. Registering or submitting an application alone
            doesn’t give you access to the directory.
          </p>
          <p className="mt-3 leading-relaxed">
            If your account is linked to an approved creative profile, you can try all paid membership features
            for free during the preview, including the directory, Jobs and the Community Dashboard.
            This temporary access ends when the directory and paid subscriptions open to the public.
          </p>
        </section>
      )}

      <article className="@container flow-root rounded-[28px] border border-brand-mint bg-linear-[120deg] from-brand-mint/40 to-white to-80% p-5 text-[1.0625rem] leading-[1.52] md:p-11 md:text-[1.1875rem]">
        <figure className="mb-6 flex items-center gap-3.5 overflow-hidden rounded-2xl bg-brand-green p-3 text-brand-cream md:float-left md:mr-[5%] md:block md:w-[32%] md:rounded-[21px] md:p-0">
          {portrait && (
            // The directory stores the portrait as an inline data URL.
            // eslint-disable-next-line @next/next/no-img-element
            <img src={portrait} alt="" className="size-[76px] shrink-0 rounded-full object-cover md:aspect-square md:size-auto md:w-full md:rounded-none" />
          )}
          <figcaption className="text-sm md:px-6 md:py-5 md:text-base">
            <span className="mb-1 block font-heading text-[23px] leading-[1.12] md:text-[28px]">Aneesa Khan</span>
            Founder &amp; CEO
          </figcaption>
        </figure>
        <h1 className="mb-5 font-heading text-[31px] leading-[1.12] text-balance text-brand-green md:mb-6 md:text-[42px]">
          Dear fellow creatives,
        </h1>
        <p className="mb-[17px] text-pretty">
          If you Google “Pakistani creatives” or “Pakistanis in media,” you’ll get the same results. Riz Ahmed, Mahira Khan, Sharmeen Obaid-Chinoy, Kumail Nanjiani, Fawad Khan. All incredible creatives and trailblazers. But what about the rest of us?
        </p>
        <p className="mb-[17px] text-pretty">
          What if we didn’t have to wait to go viral? What if we could be discovered on the merits of our own work?
        </p>
        <p className="mb-[17px] text-pretty">
          It wasn’t until I took my second short film, <em>Criteria Kya Hai?</em>, on the festival circuit that I realized just how expansive the Pakistani creative community is. The film screened at over ten festivals worldwide and now has over 22,000 views on YouTube.
        </p>
        <p className="mb-[17px] text-pretty">
          Between the conversations I had with people after screenings and the discussions about the film online, I kept coming back to the same question.
        </p>
        <p className="my-7 clear-both w-full font-heading text-[clamp(1.125rem,7.3cqw,2.5rem)] leading-[1.2] text-balance text-brand-green @min-[35rem]:text-[clamp(1.25rem,3.7cqw,2.375rem)]">
          There were so many of us. Why did we still feel so disconnected?
        </p>
        <p className="mb-[17px] text-pretty">
          We all wanted a way to find each other. And even when you do find someone you’d love to work with, it’s daunting to approach them when you have no idea how receptive they’ll be. Our industry can be so cliquey that it’s enough to put you off pursuing a project altogether.
        </p>
        <p className="mb-[17px] text-pretty">
          That’s why I started the Pakistani Creative Collective. I wanted you to be able to log in, come across someone whose work you love and know they’re open to connecting. And I wanted them to be able to find you, too.
        </p>
        <p className="mb-[17px] text-pretty">
          We deserve a space that reflects the talent our culture has to offer.
        </p>
        <p className="mb-[17px] text-pretty">
          If the Pakistani Creative Collective feels exclusionary to you, that’s how we’ve always felt. We deserve a place for us.
        </p>
        <footer className="mt-6 text-brand-green">
          <span className="block font-heading text-[28px] leading-[1.12] md:text-[34px]">Aneesa Khan</span>
          <a href="https://aneesatalks.com" target="_blank" rel="noopener noreferrer"
            className="mt-1 inline-block text-base underline underline-offset-4">
            aneesatalks.com
          </a>
        </footer>
      </article>

      <section aria-labelledby="team">
        <h2 id="team" className="mb-5 font-heading text-3xl text-brand-green">Our Team</h2>
        <div className="grid gap-4 md:grid-cols-3">
          {TEAM.map(({ slug, name, title }) => {
            const profile = profiles.find((person) => person.slug === slug);
            const path = `/directory/${slug}`;
            const href = canBrowse ? path : `/auth/signin?next=${encodeURIComponent(path)}`;
            const style = "flex items-center gap-4 rounded-3xl bg-brand-green p-5 text-white md:flex-col md:py-7 md:text-center";
            const card = (
              <>
                {profile?.headshot ? (
                  // Directory headshots are stored as inline data URLs.
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={profile.headshot} alt="" className="size-20 shrink-0 rounded-full object-cover md:size-32" />
                ) : (
                  <span aria-hidden className="grid size-20 shrink-0 place-items-center rounded-full bg-brand-mint font-heading text-2xl text-brand-green md:size-32">
                    {name.split(" ").map((part) => part[0]).join("")}
                  </span>
                )}
                <div>
                  <h3 className="font-heading text-xl sm:text-2xl">{name}</h3>
                  <p className="mt-1 text-sm text-brand-mint">{title}</p>
                  {profile && (canBrowse || !session) && (
                    <span className="mt-3 inline-block text-sm font-semibold underline underline-offset-4">
                      {canBrowse ? "View profile →" : "Sign in to view profile →"}
                    </span>
                  )}
                </div>
              </>
            );
            return profile && (canBrowse || !session) ? (
              <Link key={slug} href={href} className={`${style} transition-colors hover:bg-brand-green/90 focus-visible:outline-2 focus-visible:outline-brand-green focus-visible:outline-offset-4`}>
                {card}
              </Link>
            ) : (
              <div key={slug} className={style}>{card}</div>
            );
          })}
        </div>
      </section>

      <FAQs preview={preview} />
    </div>
  );
}
