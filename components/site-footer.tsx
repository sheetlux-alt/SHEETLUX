import Link from "next/link";
import { Logo } from "@/components/brand";

export function SiteFooter() {
  return (
    <footer className="mt-20 border-t border-line bg-[#f3f1ea]">
      <div className="shell grid gap-10 py-12 sm:grid-cols-2 lg:grid-cols-4">
        <div>
          <Logo />
          <p className="mt-4 max-w-[220px] text-[13px] leading-relaxed text-muted">
            A marketplace for nearby print shops. Clear prices, verified stores, and printing you can track.
          </p>
        </div>
        <div>
          <p className="mb-3 text-[11px] font-semibold uppercase tracking-[0.12em] text-muted">Customers</p>
          <ul className="space-y-2 text-[13.5px] text-ink">
            <li><Link href="/stores" className="muted-link">Find a print shop</Link></li>
            <li><Link href="/dashboard/orders" className="muted-link">Track an order</Link></li>
            <li><Link href="/dashboard" className="muted-link">My account</Link></li>
          </ul>
        </div>
        <div>
          <p className="mb-3 text-[11px] font-semibold uppercase tracking-[0.12em] text-muted">Shops</p>
          <ul className="space-y-2 text-[13.5px]">
            <li><Link href="/partner-desk/apply" className="muted-link">List your shop</Link></li>
            <li><Link href="/partner-desk" className="muted-link">Partner desk</Link></li>
            <li><Link href="/partner-desk/devices" className="muted-link">Printing agent</Link></li>
          </ul>
        </div>
        <div>
          <p className="mb-3 text-[11px] font-semibold uppercase tracking-[0.12em] text-muted">Company</p>
          <ul className="space-y-2 text-[13.5px]">
            <li><Link href="/#how" className="muted-link">How it works</Link></li>
            <li><Link href="/help" className="muted-link">Help and support</Link></li>
            <li><a href="mailto:support@sheetlux.in" className="muted-link">support@sheetlux.in</a></li>
          </ul>
        </div>
      </div>
      <div className="border-t border-line">
        <div className="shell flex flex-col items-start justify-between gap-2 py-5 text-[12px] text-muted sm:flex-row sm:items-center">
          <p>© {new Date().getFullYear()} SheetLux. All prices are set by individual shops.</p>
          <p className="font-mono uppercase tracking-[0.1em]">Made for India</p>
        </div>
      </div>
    </footer>
  );
}
