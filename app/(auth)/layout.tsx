import Link from "next/link";
import { Logo } from "@/components/brand";

export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="min-h-screen lg:grid lg:grid-cols-[1.05fr_1fr]">
      <aside className="relative hidden overflow-hidden bg-accent px-14 py-12 text-white lg:flex lg:flex-col lg:justify-between">
        <div className="absolute inset-0 opacity-[0.16]" aria-hidden="true">
          <div className="absolute -left-24 top-24 h-[420px] w-[420px] rounded-full border border-white/40" />
          <div className="absolute -left-10 top-40 h-[420px] w-[420px] rounded-full border border-white/30" />
          <div className="absolute bottom-[-120px] right-[-80px] h-[380px] w-[380px] rounded-full border border-white/30" />
        </div>
        <Link href="/" className="relative flex items-center gap-2.5 text-white">
          <span className="relative flex h-7 w-7 items-center justify-center rounded-[7px] border border-white/40">
            <span className="h-[14px] w-[9px] rounded-[2px] border border-white/70" />
          </span>
          <span className="text-[15px] font-semibold tracking-[0.12em]">SHEETLUX</span>
        </Link>
        <div className="relative max-w-md">
          <p className="display text-[34px] leading-[1.15]">
            Find a print shop. Upload your document. Get it printed.
          </p>
          <p className="mt-5 text-[14px] leading-relaxed text-white/70">
            Compare prices from verified Xerox shops near you. Track every order from upload to collection.
          </p>
        </div>
        <p className="relative text-[11px] uppercase tracking-[0.16em] text-white/50">
          Multi-vendor printing marketplace
        </p>
      </aside>
      <main className="flex min-h-screen items-center justify-center px-5 py-12">
        <div className="w-full max-w-[400px]">
          <div className="mb-8 lg:hidden">
            <Logo />
          </div>
          {children}
        </div>
      </main>
    </div>
  );
}
