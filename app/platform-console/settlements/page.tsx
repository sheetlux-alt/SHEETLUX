import { requireAdmin } from "@/lib/auth";
import { createAdminClient } from "@/lib/supabase/admin";
import { Alert, Card, CardHeader, EmptyState, Stat, buttonClass } from "@/components/ui";
import { generateStatementsAction } from "@/app/actions/admin";
import { formatDay } from "@/lib/format";
import { inr } from "@/lib/types";

export const dynamic = "force-dynamic";

export default async function SettlementsPage({
  searchParams,
}: {
  searchParams: Promise<{ generated?: string; error?: string }>;
}) {
  await requireAdmin();
  const { generated, error } = await searchParams;
  const admin = createAdminClient();

  const [{ data: statements }, { data: ledger }] = await Promise.all([
    admin
      .from("monthly_statements")
      .select("*, shops (name, city)")
      .order("period", { ascending: false })
      .order("payable_paise", { ascending: false })
      .limit(60),
    admin.from("commission_ledger").select("gross_paise, commission_paise, merchant_paise, status").limit(5000),
  ]);

  const gross = (ledger ?? []).filter((l) => l.status !== "reversed").reduce((s, l) => s + Number(l.gross_paise), 0);
  const commission = (ledger ?? []).filter((l) => l.status !== "reversed").reduce((s, l) => s + Number(l.commission_paise), 0);
  const payable = (ledger ?? []).filter((l) => l.status !== "reversed").reduce((s, l) => s + Number(l.merchant_paise), 0);
  const currentMonth = new Date().toISOString().slice(0, 7);

  return (
    <div>
      <div className="mb-5">
        <p className="mb-1 text-[11px] uppercase tracking-[0.12em] text-muted">Platform console</p>
        <h1 className="display text-[28px] text-ink">Commission and payouts</h1>
        <p className="text-[13px] text-muted">Entries are created per order. Payout transfer is a separate, manual step.</p>
      </div>

      {generated ? <div className="mb-4"><Alert tone="success">Generated {generated} statement(s).</Alert></div> : null}
      {error ? <div className="mb-4"><Alert tone="danger">{error}</Alert></div> : null}

      <div className="mb-5 grid gap-3 sm:grid-cols-3">
        <Stat label="Gross order value" value={inr(gross)} />
        <Stat label="Commission earned" value={inr(commission)} />
        <Stat label="Merchant payable" value={inr(payable)} />
      </div>

      <Card>
        <CardHeader
          title="Generate monthly statements"
          description="Uses ledger entries for the chosen month"
        />
        <form action={generateStatementsAction} className="flex flex-wrap items-end gap-3 px-5 py-4">
          <div>
            <label className="label" htmlFor="period">Month</label>
            <input id="period" name="period" type="month" defaultValue={currentMonth} className="field" required />
          </div>
          <button type="submit" className={buttonClass("primary")}>Generate</button>
          <p className="text-[11.5px] text-muted">Re-running updates the same month. It does not duplicate rows.</p>
        </form>
      </Card>

      <Card className="mt-5">
        <CardHeader title="Statements" />
        {!statements?.length ? (
          <EmptyState title="No statements yet" description="Generate a month to see per-shop statements." />
        ) : (
          <div className="overflow-x-auto">
            <table className="data">
              <thead>
                <tr><th>Month</th><th>Shop</th><th>Gross</th><th>Commission</th><th>Fixed</th><th>Payable</th><th>Status</th></tr>
              </thead>
              <tbody>
                {statements.map((statement) => (
                  <tr key={statement.id}>
                    <td className="whitespace-nowrap">{formatDay(statement.period)}</td>
                    <td>{(statement.shops as { name?: string } | null)?.name ?? "—"}<br /><span className="text-[10.5px] text-muted">{(statement.shops as { city?: string } | null)?.city ?? ""}</span></td>
                    <td>{inr(statement.gross_paise)}</td>
                    <td className="text-muted">−{inr(statement.commission_paise)}</td>
                    <td className="text-muted">−{inr(statement.fixed_fee_paise)}</td>
                    <td className="font-medium">{inr(statement.payable_paise)}</td>
                    <td className="text-muted">{statement.status}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>
    </div>
  );
}
