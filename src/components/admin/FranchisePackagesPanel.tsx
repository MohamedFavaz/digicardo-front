"use client";
import { useCallback, useEffect, useState } from "react";
import { Loader2, Package, Plus, Trash2 } from "lucide-react";
import { DataTable, EmptyState, Panel, StatusPill } from "@/components/console/ui";
import { FranchiseApiError, franchiseApi, rupees, shortDate } from "@/lib/franchise/api";

export interface FranchisePackage {
  id: string;
  name: string;
  price: string | number;
  card_credits: number;
  description?: string | null;
  is_active: boolean;
  purchases_count?: number;
}

interface Purchase {
  id: string;
  name: string;
  price: string | number;
  card_credits: number;
  is_fee: boolean;
  purchased_on: string;
  note?: string | null;
}

interface PurchasesData {
  purchases: Purchase[];
  credits: { card_limit: number; cards_used: number; remaining: number };
}

const input = "h-10 w-full rounded-xl border border-border bg-white px-3 text-sm focus:outline-none focus:ring-2 focus:ring-[#343C22]/20";
const today = () => new Date().toLocaleDateString("en-CA");

/** "Starter 200 · ₹25,000 · 200 cards" */
export function packageLabel(p: Pick<FranchisePackage, "name" | "price" | "card_credits">): string {
  return `${p.name} · ${rupees(p.price)} · ${p.card_credits} cards`;
}

/**
 * Admin: packages this franchise bought. Selling one bills the franchise and adds its card credits
 * at once; the money counts as revenue only when a payment is recorded below.
 */
export function FranchisePackagesPanel({ franchiseId, onChange }: { franchiseId: string; onChange?: () => void }) {
  const [data, setData] = useState<PurchasesData | null>(null);
  const [catalogue, setCatalogue] = useState<FranchisePackage[]>([]);
  const [adding, setAdding] = useState(false);
  const [form, setForm] = useState({ franchise_package_id: "", purchased_on: today(), note: "" });
  const [busy, setBusy] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});

  const load = useCallback(() => {
    franchiseApi<PurchasesData>(`admin/franchises/${franchiseId}/packages`)
      .then((r) => setData(r.data))
      .catch((e) => setErrors({ form: e.message }));
  }, [franchiseId]);
  useEffect(load, [load]);

  function open() {
    setErrors({});
    franchiseApi<FranchisePackage[]>("admin/franchise-packages?active=1")
      .then((r) => {
        setCatalogue(r.data);
        setForm({ franchise_package_id: r.data[0]?.id ?? "", purchased_on: today(), note: "" });
        setAdding(true);
      })
      .catch((e) => setErrors({ form: e.message }));
  }

  async function sell(e: React.FormEvent) {
    e.preventDefault();
    const pkg = catalogue.find((p) => p.id === form.franchise_package_id);
    if (!pkg) return setErrors({ franchise_package_id: "Choose a package." });
    if (!confirm(`Add ${packageLabel(pkg)}? The franchise gets ${pkg.card_credits} card credits now and owes ${rupees(pkg.price)} until you record its payment.`)) return;
    setBusy(true);
    setErrors({});
    try {
      await franchiseApi(`admin/franchises/${franchiseId}/packages`, {
        method: "POST",
        body: { franchise_package_id: pkg.id, purchased_on: form.purchased_on || null, note: form.note || null },
      });
      setAdding(false);
      load();
      onChange?.();
    } catch (err) {
      setErrors(err instanceof FranchiseApiError && Object.keys(err.fields).length ? err.fields : { form: err instanceof Error ? err.message : "Couldn't add the package." });
    } finally {
      setBusy(false);
    }
  }

  async function cancel(p: Purchase) {
    if (!confirm(`Remove ${p.name} (${shortDate(p.purchased_on)})? Its ${p.card_credits} card credits are taken back and the ${rupees(p.price)} bill is removed. Payments already recorded stay.`)) return;
    setErrors({});
    try {
      await franchiseApi(`admin/franchises/${franchiseId}/packages/${p.id}`, { method: "DELETE" });
      load();
      onChange?.();
    } catch (err) {
      const msg = err instanceof FranchiseApiError ? err.fields.purchase || err.message : "Couldn't remove.";
      setErrors({ form: msg });
    }
  }

  const c = data?.credits;

  return (
    <Panel
      title="Packages"
      description="One-time packages of card credits sold to this franchise. Adding one gives the credits now; it counts as your revenue only when its payment is recorded."
      action={
        !adding && (
          <button type="button" onClick={open} className="inline-flex h-10 items-center gap-2 rounded-full bg-[#343C22] px-4 text-sm font-medium text-white hover:bg-[#4B5634]">
            <Plus className="h-4 w-4" /> Add package
          </button>
        )
      }
    >
      <div className="grid grid-cols-3 gap-px bg-[#E9E9E2]">
        {[
          { label: "Credits allocated", value: c?.card_limit },
          { label: "Cards made", value: c?.cards_used },
          { label: "Credits left", value: c?.remaining },
        ].map((x) => (
          <div key={x.label} className="bg-[#FBFBF8] px-5 py-4">
            <p className="text-sm text-muted-foreground">{x.label}</p>
            <p className="mt-1 text-[24px] font-light tracking-tight text-[#121212]">
              {c ? x.value?.toLocaleString("en-IN") : <span className="skeleton inline-block h-6 w-12 rounded-md align-middle" />}
            </p>
          </div>
        ))}
      </div>

      {adding && (
        <form onSubmit={sell} className="grid gap-4 border-t border-border p-5 sm:grid-cols-2 lg:grid-cols-4">
          {catalogue.length === 0 ? (
            <p className="text-sm text-muted-foreground sm:col-span-2 lg:col-span-4">
              No active packages yet. Create one under <a href="/admin/franchise-packages" className="font-medium text-[#343C22] underline">Franchise packages</a>.
            </p>
          ) : (
            <>
              <label className="block space-y-1.5 text-sm sm:col-span-2">
                <span className="font-medium">Package</span>
                <select className={input} value={form.franchise_package_id} onChange={(e) => setForm({ ...form, franchise_package_id: e.target.value })}>
                  {catalogue.map((p) => (
                    <option key={p.id} value={p.id}>
                      {packageLabel(p)}
                    </option>
                  ))}
                </select>
                {errors.franchise_package_id && <span className="block text-xs text-destructive">{errors.franchise_package_id}</span>}
              </label>
              <label className="block space-y-1.5 text-sm">
                <span className="font-medium">Purchase date</span>
                <input type="date" max={today()} className={input} value={form.purchased_on} onChange={(e) => setForm({ ...form, purchased_on: e.target.value })} />
                {errors.purchased_on && <span className="block text-xs text-destructive">{errors.purchased_on}</span>}
              </label>
              <label className="block space-y-1.5 text-sm">
                <span className="font-medium">Note (optional)</span>
                <input className={input} value={form.note} maxLength={500} onChange={(e) => setForm({ ...form, note: e.target.value })} />
              </label>
            </>
          )}
          <div className="flex items-center gap-2 sm:col-span-2 lg:col-span-4">
            <button type="button" onClick={() => setAdding(false)} className="h-10 rounded-full px-4 text-sm font-medium hover:bg-muted">
              Cancel
            </button>
            {catalogue.length > 0 && (
              <button type="submit" disabled={busy} className="inline-flex h-10 items-center gap-2 rounded-full bg-[#343C22] px-4 text-sm font-medium text-white hover:bg-[#4B5634] disabled:opacity-60">
                {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Package className="h-4 w-4" />}
                Add package
              </button>
            )}
          </div>
        </form>
      )}

      {errors.form && <p className="mx-5 my-3 rounded-xl bg-[#FDECEC] px-3 py-2 text-sm text-destructive">{errors.form}</p>}

      {data && data.purchases.length === 0 ? (
        <EmptyState icon={Package} title="No packages yet" text="Add a package to give this franchise card credits." />
      ) : (
        data && (
          <DataTable head={["Package", "Price", "Credits", "Date", ""]}>
            {data.purchases.map((p) => (
              <tr key={p.id}>
                <td className="px-5 py-3">
                  <span className="font-medium">{p.name}</span>
                  {p.is_fee && <StatusPill tone="neutral" className="ml-2">One-time fee</StatusPill>}
                  {p.note && <p className="text-xs text-muted-foreground">{p.note}</p>}
                </td>
                <td className="px-5 py-3">{rupees(p.price)}</td>
                <td className="px-5 py-3">{p.is_fee ? "—" : p.card_credits.toLocaleString("en-IN")}</td>
                <td className="px-5 py-3 text-muted-foreground">{shortDate(p.purchased_on)}</td>
                <td className="px-5 py-3 text-right">
                  {!p.is_fee && (
                    <button type="button" onClick={() => void cancel(p)} aria-label={`Remove ${p.name}`} className="inline-flex h-8 w-8 items-center justify-center rounded-full text-destructive hover:bg-[#FDECEC]">
                      <Trash2 className="h-4 w-4" />
                    </button>
                  )}
                </td>
              </tr>
            ))}
          </DataTable>
        )
      )}
    </Panel>
  );
}
