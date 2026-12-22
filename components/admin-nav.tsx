"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import clsx from "clsx";

const LINKS = [
  { href: "/platform-console", label: "Overview" },
  { href: "/platform-console/merchants", label: "Merchants" },
  { href: "/platform-console/orders", label: "Orders" },
  { href: "/platform-console/settlements", label: "Commission & payouts" },
  { href: "/platform-console/settings", label: "Platform settings" },
  { href: "/platform-console/audit", label: "Audit log" },
];

export function AdminNav() {
  const pathname = usePathname();
  return (
    <nav className="-mx-1 flex gap-1 overflow-x-auto pb-1 lg:mx-0 lg:flex-col lg:overflow-visible">
      {LINKS.map((link) => {
        const active = pathname === link.href;
        return (
          <Link
            key={link.href}
            href={link.href}
            className={clsx(
              "whitespace-nowrap rounded-lg px-2.5 py-2 text-[13px] transition",
              active ? "bg-[#e8efeb] font-medium text-accent" : "text-muted hover:bg-[#edeae2] hover:text-ink",
            )}
          >
            {link.label}
          </Link>
        );
      })}
    </nav>
  );
}
