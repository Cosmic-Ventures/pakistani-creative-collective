import NavLink from "@/components/NavLink";
import { getSession } from "@/lib/session";
import { logoutAction } from "@/lib/auth-actions";
import Logo from "@/components/Logo";
import MobileMenu from "@/components/MobileMenu";
import { canBrowseSite } from "@/lib/site-gate";

type Item = { href: string; label: string; tone?: "admin" };

export default async function Nav() {
  const session = await getSession();
  const isMember = session?.role === "PAID" || session?.role === "ADMIN";
  const isAdmin = session?.role === "ADMIN";
  const prelaunch = !canBrowseSite(session);

  // One list drives both the desktop bar and the phone menu, so they can't drift
  // apart (client, 10/22: on a phone in portrait the tabs weren't reachable).
  const links: Item[] = [{ href: "/about", label: "About" }];
  let cta: Item | null = null;

  if (prelaunch) {
    cta = { href: "/enroll", label: "Apply" };
  } else {
    links.push({ href: "/directory", label: "Directory" }, { href: "/jobs", label: "Jobs" });
    // Hidden from paid members, who have nothing to buy — but shown to admins
    // (09/01 round), who get the page as a read-only preview.
    if (!isMember || isAdmin) links.push({ href: "/subscribe", label: "Subscribe" });
    if (session && isMember) {
      links.push({ href: "/community", label: "Community" }, { href: "/account", label: "Account Dashboard" });
    }
    if (isAdmin) links.push({ href: "/admin", label: "Admin", tone: "admin" });
  }
  if (!session) {
    links.push({ href: "/auth/signin", label: "Sign in" });
    if (!prelaunch) cta = { href: "/auth/signup", label: "Join" };
  }

  const linkCls = (tone?: "admin") =>
    tone === "admin"
      ? "text-brand-mint hover:text-brand-mint/70 transition-colors"
      : "text-brand-cream/80 hover:text-brand-cream transition-colors";
  const ctaCls = "bg-brand-cream hover:bg-white text-brand-green px-4 py-1.5 rounded-full transition-colors font-semibold";

  const signOut = (cls: string) => (
    <form action={logoutAction}>
      <button className={cls}>Sign out</button>
    </form>
  );

  return (
    <header className="border-b border-brand-cream/15 bg-brand-green/95 backdrop-blur-sm sticky top-0 z-50 print:hidden">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 flex items-center justify-between h-16">
        <NavLink href="/" className="flex items-center group">
          <Logo variant="square" className="h-9 w-auto group-hover:opacity-80 transition-opacity" />
        </NavLink>

        {/* Desktop / tablet */}
        <nav className="hidden lg:flex items-center gap-5 text-sm">
          {links.map((l) => (
            <NavLink key={l.href} href={l.href} className={`inline-flex min-h-11 items-center ${linkCls(l.tone)}`}>
              {l.label}
            </NavLink>
          ))}
          {session && signOut("text-brand-cream/50 hover:text-brand-cream transition-colors")}
          {cta && (
            <NavLink href={cta.href} className={ctaCls}>
              {cta.label}
            </NavLink>
          )}
        </nav>

        {/* Phone */}
        <div className="flex items-center gap-2 lg:hidden">
          {cta && (
            <NavLink href={cta.href} className={`${ctaCls} text-sm`}>
              {cta.label}
            </NavLink>
          )}
          {(links.length > 0 || session) && (
            <MobileMenu>
              {links.map((l) => (
                <NavLink key={l.href} href={l.href} className={`${linkCls(l.tone)} px-4 py-3 rounded-xl hover:bg-brand-cream/10`}>
                  {l.label}
                </NavLink>
              ))}
              {session && signOut("w-full text-left px-4 py-3 rounded-xl text-brand-cream/60 hover:text-brand-cream hover:bg-brand-cream/10 transition-colors")}
            </MobileMenu>
          )}
        </div>
      </div>
    </header>
  );
}
