"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import clsx from "clsx";

const LINKS = [
  { href: "/dashboard", label: "Overview" },
  { href: "/stores", label: "Explore print shops" },
  { href: "/dashboard/orders", label: "My orders" },
  { href: "/dashboard/orders?status=active", label: "Active orders" },
  { href: "/dashboard/orders?status=completed", label: "Completed orders" },
  { href: "/dashboard/payments", label: "Payment history" },
  { href: "/dashboard/notifications", label: "Notifications" },
  { href: "/dashboard/profile", label: "Profile" },
  { href: "/help", label: "Help and support" },
];

export function DashboardNav() {
  const pathname = usePathname();
  return (
    <nav className="-mx-2 flex gap-1 overflow-x-auto pb-1 lg:mx-0 lg:flex-col lg:overflow-visible">
      {LINKS.map((link) => {
        const active = pathname === link.href.split("?")[0];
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
