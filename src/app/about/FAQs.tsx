import { gateEnabled } from "@/lib/site-gate";
import { getDisplayPrices } from "@/lib/stripe";

const support = (
  <a href="mailto:pcc@aneesatalks.com" className="font-semibold text-brand-green underline underline-offset-4">
    pcc@aneesatalks.com
  </a>
);

export default async function FAQs({ preview }: { preview: boolean }) {
  // Advertise the planned rates during prelaunch. Once checkout opens,
  // use the same price source as the subscription page.
  const prelaunch = gateEnabled();
  const prices = prelaunch ? { monthly: "$6.99", annual: "$70" } : await getDisplayPrices();

  const groups = [
    {
      title: "Joining the Collective",
      items: [
        {
          q: "Who can join the Pakistani Creative Collective?",
          a: "Pakistani creatives working in film, music, fashion, art, media and other creative disciplines, whether you’re based in Pakistan or anywhere else in the world.",
        },
        {
          q: "Can I apply if I’m just starting my creative career?",
          a: "Absolutely. PCC welcomes creatives at every stage of their career, from emerging talent to established industry professionals.",
        },
        {
          q: "Does it cost anything to be listed in the directory?",
          a: "No. Applying, creating a profile and keeping your listing in the directory are free.",
        },
        {
          q: "How long does the application review process take?",
          a: "Aneesa Talks reviews each application individually. Review times depend on how many applications we receive. We’ll email you once we’ve made a decision.",
        },
        {
          q: "Can I list multiple creative disciplines and locations?",
          a: "Yes. You can select multiple creative roles and mediums and list up to three locations on your profile.",
        },
      ],
    },
    {
      title: "Membership & Access",
      items: [
        {
          q: "What’s the difference between a registered creative and a paid member?",
          a: "A registered creative has an approved directory profile so others can discover their work. Paid membership gives you access to the platform’s networking, hiring and collaboration features. You can be both.",
        },
        {
          q: "Do I need to be a Pakistani creative to purchase a membership?",
          a: "No. Anyone interested in discovering, hiring or collaborating with Pakistani creatives can join, including individuals, agencies, production companies and organizations.",
        },
        {
          q: "What does a paid membership include, and how much does it cost?",
          a: (
            <>
              <p>
                {prelaunch ? "At launch, membership will cost " : "Membership costs "}
                <strong>{prices.monthly} USD/month or {prices.annual} USD/year</strong>. It includes
              </p>
              <ul className="mt-2 list-disc space-y-1 pl-5 marker:text-brand-green">
                <li>Full creative profiles and portfolios</li>
                <li>Advanced directory search and filters</li>
                <li>Contact requests and introductions through Aneesa Talks</li>
                <li>Posting and applying for jobs</li>
                <li>Access to the Community Dashboard</li>
                <li>Bookmarks for profiles, jobs and community posts</li>
              </ul>
            </>
          ),
        },
        ...(preview ? [{
          q: "What happens when my complimentary preview access ends?",
          a: "Your approved directory listing stays free. When PCC launches publicly, you can choose to subscribe to keep using paid features. You won’t be charged automatically for participating in the preview.",
        }] : []),
        {
          q: "How do I cancel my membership?",
          a: "If you have a paid subscription, go to Account Dashboard → Manage Subscription. You can cancel at any time and keep access until the end of your current billing period.",
        },
      ],
    },
    {
      title: "Connecting, Collaborating & Finding Work",
      items: [
        {
          q: "How do I contact a creative?",
          a: "Visit their profile and select Submit contact request. Aneesa Talks reviews your request and facilitates the introduction. The creative decides whether to respond.",
        },
        {
          q: "What is the Work For Hire card?",
          a: "It shows a creative’s roles, rate structure, preferred collaborators, project types and willingness to travel. Creatives choose whether to display their rates.",
        },
        {
          q: "Why wasn’t my contact request sent?",
          a: "Creatives can choose which experience levels they’re open to working with. If yours doesn’t match, the request won’t go through. If they haven’t specified a preference, our team will check with them first.",
        },
        {
          q: "What is the Community Dashboard?",
          a: "It’s a private space for members to share work, find collaborators, promote events, discover funding opportunities and let others know they’re available for work. You need a linked creative profile to post, comment or react.",
        },
        {
          q: "How do I post or apply for a job?",
          a: "Visit Jobs to browse openings, apply or select Post a Role. You can manage your listings and applications through My Jobs.",
        },
        {
          q: "Can I post unpaid opportunities or volunteer collaborations?",
          a: "Yes. Please state whether the opportunity is paid, unpaid or volunteer-based so creatives can make an informed decision before applying.",
        },
        {
          q: "How are featured creatives selected?",
          a: "Aneesa Talks selects approved creatives for the directory’s Spotlight section. The rotating carousel on Jobs also showcases creatives from across the directory.",
        },
      ],
    },
    {
      title: "Managing Your Profile & Privacy",
      items: [
        {
          q: "How do I update or remove my profile?",
          a: <>Go to Account Dashboard → My Profile to edit your information. To request removal of your listing, email {support}.</>,
        },
        {
          q: "How does PCC protect my personal information?",
          a: "Your email address, phone number and private application details stay confidential. Aneesa Talks handles contact requests, and you decide whether to respond.",
        },
        {
          q: "Who do I contact for help?",
          a: <>Go to Account Dashboard → Customer Support or email {support}.</>,
        },
      ],
    },
  ];

  return (
    <section aria-labelledby="faqs">
      <h2 id="faqs" className="font-heading text-3xl text-brand-green">Frequently asked questions</h2>
      {groups.map(({ title, items }) => (
        <div key={title} className="mt-8">
          <h3 className="mb-4 font-heading text-2xl text-brand-green">{title}</h3>
          <div className="space-y-3">
            {items.map(({ q, a }) => (
              <details key={q} className="group rounded-2xl border border-brand-green/10 bg-white px-5 py-4">
                <summary className="flex cursor-pointer list-none justify-between gap-4 font-semibold text-brand-green">
                  {q}
                  <span aria-hidden className="shrink-0 text-brand-green/60 transition-transform group-open:rotate-45">+</span>
                </summary>
                <div className="mt-3 text-sm leading-relaxed text-brand-brown/85 sm:text-base">{a}</div>
              </details>
            ))}
          </div>
        </div>
      ))}
    </section>
  );
}
