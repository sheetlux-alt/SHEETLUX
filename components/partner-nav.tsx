"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import clsx from "clsx";

const LINKS = [
  { href: "/partner-desk", label: "Overview" },
  { href: "/partner-desk/orders", label: "Orders" },
  { href: "/partner-desk/print-queue", label: "Print queue" },
  { href: "/partner-desk/prices", label: "Printing prices" },
  { href: "/partner-desk/devices", label: "Printer devices" },
  { href: "/partner-desk/earnings", label: "Revenue" },
  { href: "/partner-desk/profile", label: "Store profile" },
  { href: "/partner-desk/settings", label: "Settings" },
];

export function PartnerNav() {
  const pathname = usePathname();
  return (
    <nav className="-mx-1 flex gap-1 overflow-x-auto pb-1 lg:mx-0 lg:flex-col lg:overflow-visible">
      {LINKS.map((link) => {
        const active = pathname === link.href || (link.href !== "/partner-desk" && pathname.startsWith(link.href));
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
