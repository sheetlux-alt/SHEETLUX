import { requireAdmin } from "@/lib/auth";
import { getPlatformSettings } from "@/lib/settings";
import { isCashfreeConfigured } from "@/lib/payments/cashfree";
import { Alert, Card, CardHeader, buttonClass } from "@/components/ui";
import { updatePlatformSettingsAction } from "@/app/actions/admin";
import { formatDate } from "@/lib/format";

export const dynamic = "force-dynamic";

function Toggle({
  name,
  label,
  description,
  defaultChecked,
  danger,
}: {
  name: string;
  label: string;
  description: string;
  defaultChecked: boolean;
  danger?: boolean;
}) {
  return (
    <label className="flex items-start justify-between gap-4 rounded-lg border border-line px-4 py-3">
      <span>
        <span className={`block text-[13.5px] font-medium ${danger ? "text-danger" : "text-ink"}`}>{label}</span>
        <span className="mt-0.5 block text-[12px] text-muted">{description}</span>
      </span>
      <input type="checkbox" name={name} defaultChecked={defaultChecked} className="mt-1 h-4 w-4 accent-[#123d32]" />
    </label>
  );
}

export default async function ConsoleSettings({
  searchParams,
}: {
  searchParams: Promise<{ ok?: string; error?: string }>;
}) {
  await requireAdmin();
  const { ok, error } = await searchParams;
  const settings = await getPlatformSettings();
  const cashfreeReady = isCashfreeConfigured();

  return (
    <div className="max-w-3xl">
      <div className="mb-5">
        <p className="mb-1 text-[11px] uppercase tracking-[0.12em] text-muted">Platform console</p>
        <h1 className="display text-[28px] text-ink">Platform settings</h1>
        <p className="text-[13px] text-muted">These switches are enforced by the server, not only by the interface.</p>
      </div>

      {ok ? <div className="mb-4"><Alert tone="success">Settings saved.</Alert></div> : null}
      {error ? <div className="mb-4"><Alert tone="danger">{error}</Alert></div> : null}
      {!cashfreeReady ? (
        <div className="mb-4">
          <Alert tone="warning">
            Cashfree keys are not set on the server. Online payment must stay off until CASHFREE_APP_ID and CASHFREE_SECRET_KEY are configured.
          </Alert>
        </div>
      ) : null}

      <form action={updatePlatformSettingsAction} className="space-y-5">
        <Card>
          <CardHeader title="Availability" />
          <div className="space-y-3 px-5 py-5">
            <Toggle
              name="maintenance_mode"
              label="Maintenance mode"
              description="Blocks new buyer orders and payment start. The marketplace shows a maintenance notice. Admin and merchant tools keep working."
              defaultChecked={settings.maintenance_mode}
              danger
            />
            <Toggle
              name="online_payment_enabled"
              label="Online payment"
              description="Shows Cashfree checkout to buyers and allows payment sessions to be created."
              defaultChecked={settings.online_payment_enabled}
            />
            <Toggle
              name="cash_at_store_enabled"
              label="Cash at store"
              description="Lets buyers choose to pay at the shop. The shop confirms the cash."
              defaultChecked={settings.cash_at_store_enabled}
            />
          </div>
        </Card>

        <Card>
          <CardHeader title="Commission" description="New orders use the rule at the time they are placed" />
          <div className="grid gap-4 px-5 py-5 sm:grid-cols-2">
            <div>
              <label className="label" htmlFor="commission_type">Model</label>
              <select id="commission_type" name="commission_type" defaultValue={settings.commission_type} className="field">
                <option value="percentage">Percentage of order value</option>
                <option value="fixed">Fixed monthly fee</option>
                <option value="hybrid">Percentage plus monthly fee</option>
              </select>
            </div>
            <div>
              <label className="label" htmlFor="commission_percent">Percentage</label>
              <input
                id="commission_percent"
                name="commission_percent"
                type="number"
                min={0}
                max={100}
                step="0.5"
                defaultValue={settings.commission_percent}
                className="field"
              />
            </div>
            <div>
              <label className="label" htmlFor="monthly_fee">Monthly fee (₹)</label>
              <input
                id="monthly_fee"
                name="monthly_fee"
                type="number"
                min={0}
                step="1"
                defaultValue={settings.monthly_fee_paise / 100}
                className="field"
              />
            </div>
            <div>
              <label className="label" htmlFor="support_email">Support email</label>
              <input id="support_email" name="support_email" type="email" defaultValue={settings.support_email} className="field" />
            </div>
            <p className="text-[11.5px] text-muted sm:col-span-2">
              Each order stores its own commission snapshot and ledger entry. Changing the rate never changes past orders.
              Last changed {settings.updated_at ? formatDate(settings.updated_at) : "—"}.
            </p>
          </div>
        </Card>

        <button type="submit" className={buttonClass("primary")}>Save settings</button>
      </form>
    </div>
  );
}
