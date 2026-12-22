import type { Metadata } from "next";
import Link from "next/link";
import { SectionTitle, buttonClass } from "@/components/ui";

export const metadata: Metadata = { title: "Help and support" };

const FAQ = [
  {
    q: "Which files can I print?",
    a: "PDF, JPG and PNG, up to 20 MB per file. Page counts are checked on our server. Office documents such as DOCX must be exported to PDF before uploading.",
  },
  {
    q: "Why do prices differ between shops?",
    a: "Each shop publishes its own price list. You see the prices of the shop you select. The quote is calculated on our server, and the final total is fixed when the order is placed.",
  },
  {
    q: "Can I pay at the shop?",
    a: "Yes, when the shop and the platform allow cash at store. SheetLux can switch online payment and cash at store on or off from the platform console.",
  },
  {
    q: "How do I track my order?",
    a: "Open My orders. Every status change from the shop is recorded on the order timeline, and you receive a notification.",
  },
  {
    q: "Are my documents private?",
    a: "Documents are stored in a private bucket. Only you, the shop handling your order, and platform administrators can create short-lived download links.",
  },
];

export default function HelpPage() {
  return (
    <div className="shell max-w-3xl py-12">
      <SectionTitle eyebrow="Support" title="Help and support" description="Answers to common questions about orders, files and payments." />
      <div className="divide-y divide-line border-y border-line">
        {FAQ.map((item) => (
          <details key={item.q} className="group py-4">
            <summary className="flex cursor-pointer list-none items-center justify-between text-[14px] font-medium text-ink">
              {item.q}
              <span className="text-muted transition group-open:rotate-45">+</span>
            </summary>
            <p className="mt-2 max-w-2xl text-[13.5px] leading-relaxed text-muted">{item.a}</p>
          </details>
        ))}
      </div>
      <div className="mt-8 rounded-xl border border-line bg-surface p-6">
        <p className="text-[14px] font-medium text-ink">Still need help?</p>
        <p className="mt-1 text-[13px] text-muted">Write to support with your order number. We reply on business days.</p>
        <div className="mt-4 flex flex-wrap gap-2">
          <a href="mailto:support@sheetlux.in" className={buttonClass("primary")}>Email support</a>
          <Link href="/dashboard/orders" className={buttonClass("secondary")}>Review my orders</Link>
        </div>
      </div>
    </div>
  );
}
