"use client";

import Link, { useLinkStatus } from "next/link";
import { usePathname } from "next/navigation";

function Pending() {
  const { pending } = useLinkStatus();
  return pending ? <span className="sr-only" data-navigation-pending role="status">Loading…</span> : null;
}

export default function NavLink({ href, children, className }: {
  href: string;
  children: React.ReactNode;
  className: string;
}) {
  const pathname = usePathname();
  const current = pathname === href;
  const section = current || pathname.startsWith(href + "/") || (href === "/jobs" && pathname === "/request");

  return (
    <Link
      href={href}
      aria-current={current ? "page" : section ? "location" : undefined}
      className={className}
      onClick={(event) => {
        if (event.button || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
        const menu = event.currentTarget.closest("details");
        if (menu) menu.open = false;
      }}
    >
      {children}
      <Pending />
    </Link>
  );
}
