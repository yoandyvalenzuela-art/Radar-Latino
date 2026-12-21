"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

export function TabNav({ base, tabs }: { base: string; tabs: { href: string; label: string }[] }) {
  const path = usePathname();
  return (
    <nav className="flex flex-wrap gap-1 rounded-3xl bg-white p-1 ring-1 ring-sand">
      {tabs.map((tab) => {
        const href = `${base}${tab.href}`;
        const active = path === href;
        return (
          <Link key={href} href={href} aria-current={active ? "page" : undefined}
            className={`whitespace-nowrap rounded-full px-4 py-2 text-sm font-semibold ${active ? "bg-forest text-cream" : "hover:bg-sand"}`}>
            {tab.label}
          </Link>
        );
      })}
    </nav>
  );
}
