"use client";
import { useCallback, useEffect, useState } from "react";
import { Loader2, Plus, Trash2, Wallet } from "lucide-react";
import { DataTable, EmptyState, Panel } from "@/components/console/ui";
import { FranchiseApiError, franchiseApi, rupees, shortDate } from "@/lib/franchise/api";

export interface FranchiseBilling {
  fee: number;
  per_card: number;
  billed: number;
  received: number;
  due: number;
}

interface Payment {
  id: string;
  amount: string | number;
  method?: string | null;
  reference?: string | null;
  note?: string | null;
  paid_on: string;
}

const input = "h-10 w-full rounded-xl border border-border bg-white px-3 text-sm focus:outline-none focus:ring-2 focus:ring-[#343C22]/20";
const today = () => new Date().toLocaleDateString("en-CA");
const EMPTY = { amount: "", method: "Cash", reference: "", note: "", paid_on: today() };

/** "₹30,000 due" / "Paid" / "₹500 paid ahead" for lists. */
export function dueLabel(b?: FranchiseBilling | null): { text: string; tone: "warning" | "success" | "neutral" } {
  if (!b) return { text: "—", tone: "neutral" };
  if (b.due > 0.009) return { text: `${rupees(b.due)} due`, tone: "warning" };
  if (b.due < -0.009) return { text: `${rupees(-b.due)} paid ahead`, tone: "neutral" };
  return { text: b.billed > 0 ? "Paid" : "—", tone: b.billed > 0 ? "success" : "neutral" };
}

/** Admin: what this franchise owes (fee + per-card charges), what it has paid, and recording payments. */
export function FranchisePaymentsPanel({ franchiseId, onChange }: { franchiseId: string; onChange?: () => void }) {
  const [summary, setSummary] = useState<FranchiseBilling | null>(null);
  const [payments, setPayments] = useState<Payment[] | null>(null);
  const [form, setForm] = useState(EMPTY);
  const [adding, setAdding] = useState(false);
  const [busy, setBusy] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});

  const load = useCallback(() => {
    franchiseApi<{ summary: FranchiseBilling; payments: Payment[] }>(`admin/franchises/${franchiseId}/payments`)
      .then((r) => {
        setSummary(r.data.summary);
        setPayments(r.data.payments);
      })
      .catch((e) => setErrors({ form: e.message }));
  }, [franchiseId]);
  useEffect(load, [load]);

  async function save(e: React.FormEvent) {
    e.preventDefault();
    if (!form.amount || Number(form.amount) <= 0) return setErrors({ amount: "Enter the amount received." });
    setBusy(true);
    setErrors({});
    try {
      await franchiseApi(`admin/franchises/${franchiseId}/payments`, {
        method: "POST",
        body: { amount: Number(form.amount), method: form.method || null, reference: form.reference || null, note: form.note || null, paid_on: form.paid_on || null },
      });
      setForm({ ...EMPTY, paid_on: today() });
      setAdding(false);
      load();
      onChange?.();
    } catch (err) {
      setErrors(err instanceof FranchiseApiError && Object.keys(err.fields).length ? err.fields : { form: err instanceof Error ? err.message : "Couldn't save." });
    } finally {
      setBusy(false);
    }
  }

  async function remove(p: Payment) {
    if (!confirm(`Remove the ${rupees(p.amount)} payment of ${shortDate(p.paid_on)}?`)) return;
    try {
      await franchiseApi(`admin/franchises/${franchiseId}/payments/${p.id}`, { method: "DELETE" });
      load();
      onChange?.();
    } catch (e) {
      setErrors({ form: e instanceof Error ? e.message : "Couldn't remove." });
    }
  }

  const due = summary?.due ?? 0;

  return (
    <Panel
      title="Payments from franchise"
      description="What the franchise owes you (packages, fee and any per-card charges) and what it has paid. Each payment recorded here is counted once in your Revenue."
      action={
        !adding && (
          <button
            type="button"
            onClick={() => {
              setErrors({});
              setForm({ ...EMPTY, amount: due > 0 ? String(due) : "", paid_on: today() });
              setAdding(true);
            }}
            className="inline-flex h-10 items-center gap-2 rounded-full bg-[#343C22] px-4 text-sm font-medium text-white hover:bg-[#4B5634]"
          >
            <Plus className="h-4 w-4" /> Record payment
          </button>
        )
      }
    >
      <div className="grid grid-cols-2 gap-px bg-[#E9E9E2] lg:grid-cols-4">
        {[
          { label: "Packages & fee", value: summary?.fee },
          { label: "Per-card charges", value: summary?.per_card },
          { label: "Received", value: summary?.received },
          { label: due < -0.009 ? "Paid ahead" : "Still due", value: Math.abs(due), strong: true },
        ].map((x) => (
          <div key={x.label} className={`bg-[#FBFBF8] px-5 py-4 ${x.strong && due > 0.009 ? "bg-[#FEF6E7]" : ""}`}>
            <p className="text-sm text-muted-foreground">{x.label}</p>
            <p className={`mt-1 text-[24px] font-light tracking-tight ${x.strong && due > 0.009 ? "text-[#92400E]" : "text-[#121212]"}`}>
              {summary ? rupees(x.value) : <span className="skeleton inline-block h-6 w-20 rounded-md align-middle" />}
            </p>
          </div>
        ))}
      </div>

      {adding && (
        <form onSubmit={save} className="grid gap-4 border-t border-border p-5 sm:grid-cols-2 lg:grid-cols-4">
          <label className="block space-y-1.5 text-sm">
            <span className="font-medium">Amount received (₹)</span>
            <input type="number" min={1} inputMode="decimal" className={input} value={form.amount} onChange={(e) => setForm({ ...form, amount: e.target.value })} autoFocus />
            {errors.amount && <span className="block text-xs text-destructive">{errors.amount}</span>}
          </label>
          <label className="block space-y-1.5 text-sm">
            <span className="font-medium">Method</span>
            <select className={input} value={form.method} onChange={(e) => setForm({ ...form, method: e.target.value })}>
              {["Cash", "UPI", "Bank transfer", "Cheque", "Other"].map((m) => (
                <option key={m}>{m}</option>
              ))}
            </select>
          </label>
          <label className="block space-y-1.5 text-sm">
            <span className="font-medium">Date</span>
            <input type="date" max={today()} className={input} value={form.paid_on} onChange={(e) => setForm({ ...form, paid_on: e.target.value })} />
            {errors.paid_on && <span className="block text-xs text-destructive">{errors.paid_on}</span>}
          </label>
          <label className="block space-y-1.5 text-sm">
            <span className="font-medium">Reference (optional)</span>
            <input className={input} value={form.reference} onChange={(e) => setForm({ ...form, reference: e.target.value })} placeholder="UTR / receipt no." />
          </label>
          <label className="block space-y-1.5 text-sm sm:col-span-2 lg:col-span-3">
            <span className="font-medium">Note (optional)</span>
            <input className={input} value={form.note} onChange={(e) => setForm({ ...form, note: e.target.value })} />
          </label>
          <div className="flex items-end justify-end gap-2">
            <button type="button" onClick={() => setAdding(false)} className="h-10 rounded-full px-4 text-sm font-medium hover:bg-muted">
              Cancel
            </button>
            <button type="submit" disabled={busy} className="inline-flex h-10 items-center gap-2 rounded-full bg-[#343C22] px-4 text-sm font-medium text-white hover:bg-[#4B5634] disabled:opacity-60">
              {busy && <Loader2 className="h-4 w-4 animate-spin" />}
              Save
            </button>
          </div>
        </form>
      )}
      {errors.form && <p className="px-5 pb-4 text-sm text-destructive">{errors.form}</p>}

      {payments && payments.length === 0 ? (
        <div className="border-t border-border">
          <EmptyState icon={Wallet} title="No payments recorded" text="Record each payment you receive from this franchise." />
        </div>
      ) : payments ? (
        <div className="border-t border-border">
          <DataTable head={["Date", "Amount", "Method", "Reference / note", ""]}>
            {payments.map((p) => (
              <tr key={p.id}>
                <td className="whitespace-nowrap px-5 py-3">{shortDate(p.paid_on)}</td>
                <td className="whitespace-nowrap px-5 py-3 font-medium">{rupees(p.amount)}</td>
                <td className="px-5 py-3 text-muted-foreground">{p.method ?? "—"}</td>
                <td className="px-5 py-3 text-muted-foreground">{[p.reference, p.note].filter(Boolean).join(" · ") || "—"}</td>
                <td className="px-5 py-3 text-right">
                  <button type="button" onClick={() => void remove(p)} aria-label={`Remove payment of ${rupees(p.amount)}`} className="inline-flex h-8 w-8 items-center justify-center rounded-full text-destructive hover:bg-[#FDECEC]">
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </td>
              </tr>
            ))}
          </DataTable>
        </div>
      ) : null}
    </Panel>
  );
}
