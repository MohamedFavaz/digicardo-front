"use client";
import { useCallback, useEffect, useState } from "react";
import { Loader2, Pencil, Plus, Tags, X } from "lucide-react";
import { ConsolePage, DataTable, EmptyState, PageHeader, Panel, StatusPill } from "@/components/console/ui";
import { FranchiseApiError, franchiseApi, rupees } from "@/lib/franchise/api";

interface CardPlan {
  id: string;
  name: string;
  price: string | number;
  months: number;
  description?: string | null;
  is_active: boolean;
}

const input = "h-10 w-full rounded-xl border border-border bg-white px-3 text-sm focus:outline-none focus:ring-2 focus:ring-[#343C22]/20";
const EMPTY = { name: "", price: "", months: "12", description: "" };

function validity(months: number) {
  if (months % 12 === 0) return `${months / 12} year${months === 12 ? "" : "s"}`;
  return `${months} month${months === 1 ? "" : "s"}`;
}

/**
 * Franchise owner: its own card plans and the prices it sells them at. These are the franchise's
 * prices for its customers; they don't change what the franchise pays Tapwo.
 */
export default function FranchisePlansPage() {
  const [rows, setRows] = useState<CardPlan[] | null>(null);
  const [editing, setEditing] = useState<CardPlan | "new" | null>(null);
  const [form, setForm] = useState(EMPTY);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState("");

  const load = useCallback(() => {
    franchiseApi<CardPlan[]>("franchise/card-plans")
      .then((r) => setRows(r.data))
      .catch((e) => setErrors({ page: e.message }));
  }, []);
  useEffect(load, [load]);

  function open(p: CardPlan | "new") {
    setErrors({});
    setEditing(p);
    setForm(p === "new" ? EMPTY : { name: p.name, price: String(Number(p.price)), months: String(p.months), description: p.description ?? "" });
  }

  async function save(e: React.FormEvent) {
    e.preventDefault();
    const errs: Record<string, string> = {};
    if (form.name.trim().length < 2) errs.name = "Give the plan a name.";
    if (form.price === "" || Number(form.price) < 0) errs.price = "Enter the price (0 or more).";
    const months = Number(form.months);
    if (!Number.isInteger(months) || months < 1 || months > 120) errs.months = "Between 1 and 120 months.";
    if (Object.keys(errs).length) return setErrors(errs);

    setBusy("save");
    setErrors({});
    const body = { name: form.name.trim(), price: Number(form.price), months, description: form.description.trim() || null };
    try {
      if (editing === "new") await franchiseApi("franchise/card-plans", { method: "POST", body });
      else if (editing) await franchiseApi(`franchise/card-plans/${editing.id}`, { method: "PUT", body });
      setEditing(null);
      load();
    } catch (err) {
      setErrors(err instanceof FranchiseApiError && Object.keys(err.fields).length ? err.fields : { form: err instanceof Error ? err.message : "Couldn't save." });
    } finally {
      setBusy("");
    }
  }

  async function toggle(p: CardPlan) {
    setBusy(p.id);
    try {
      await franchiseApi(`franchise/card-plans/${p.id}`, { method: "PUT", body: { is_active: !p.is_active } });
      load();
    } catch (e) {
      setErrors({ page: e instanceof Error ? e.message : "Couldn't update." });
    } finally {
      setBusy("");
    }
  }

  return (
    <ConsolePage>
      <PageHeader
        title="Plans & prices"
        description="Your own card plans and what you charge customers. The price fills in when you make a card, and you can still change it for a discount."
        actions={
          <button type="button" onClick={() => open("new")} className="inline-flex h-10 items-center gap-2 rounded-full bg-[#343C22] px-4 text-sm font-medium text-white hover:bg-[#4B5634]">
            <Plus className="h-4 w-4" /> New plan
          </button>
        }
      />

      {errors.page && <p className="rounded-xl bg-[#FDECEC] px-4 py-3 text-sm text-destructive">{errors.page}</p>}

      <Panel>
        {!rows ? (
          <div className="flex justify-center py-12">
            <Loader2 className="h-5 w-5 animate-spin text-muted-foreground" aria-label="Loading" />
          </div>
        ) : rows.length === 0 ? (
          <EmptyState icon={Tags} title="No plans yet" text="Add plans like Basic Card ₹300 or Premium Card ₹500. Your staff pick one when they make a card." />
        ) : (
          <DataTable head={["Plan", "Price", "Valid for", "Status", ""]}>
            {rows.map((p) => (
              <tr key={p.id}>
                <td className="px-5 py-3">
                  <span className="font-medium">{p.name}</span>
                  {p.description && <p className="text-xs text-muted-foreground">{p.description}</p>}
                </td>
                <td className="whitespace-nowrap px-5 py-3">{rupees(p.price)}</td>
                <td className="whitespace-nowrap px-5 py-3 text-muted-foreground">{validity(p.months)}</td>
                <td className="px-5 py-3">
                  <StatusPill tone={p.is_active ? "success" : "neutral"}>{p.is_active ? "Active" : "Inactive"}</StatusPill>
                </td>
                <td className="whitespace-nowrap px-5 py-3 text-right">
                  <button type="button" onClick={() => open(p)} aria-label={`Edit ${p.name}`} className="inline-flex h-8 w-8 items-center justify-center rounded-full text-muted-foreground hover:bg-muted">
                    <Pencil className="h-4 w-4" />
                  </button>
                  <button type="button" disabled={busy === p.id} onClick={() => void toggle(p)} className="ml-1 inline-flex h-8 items-center rounded-full border border-border px-3 text-xs font-medium hover:bg-muted disabled:opacity-60">
                    {p.is_active ? "Deactivate" : "Activate"}
                  </button>
                </td>
              </tr>
            ))}
          </DataTable>
        )}
      </Panel>

      {editing && (
        <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/40 sm:items-center sm:p-4" role="dialog" aria-modal="true" aria-label={editing === "new" ? "New plan" : "Edit plan"} onClick={() => setEditing(null)}>
          <form onSubmit={save} onClick={(e) => e.stopPropagation()} className="max-h-[92vh] w-full space-y-4 overflow-y-auto rounded-t-3xl bg-[#FBFBF8] p-5 shadow-xl sm:max-w-md sm:rounded-3xl sm:p-6">
            <div className="flex items-center justify-between">
              <h2 className="text-xl font-normal">{editing === "new" ? "New plan" : "Edit plan"}</h2>
              <button type="button" onClick={() => setEditing(null)} aria-label="Close" className="rounded-full p-1.5 text-muted-foreground hover:bg-muted">
                <X className="h-5 w-5" />
              </button>
            </div>
            <label className="block space-y-1.5 text-sm">
              <span className="font-medium">Name</span>
              <input className={input} value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} placeholder="e.g. Premium Card" autoFocus />
              {errors.name && <span className="block text-xs text-destructive">{errors.name}</span>}
            </label>
            <div className="grid gap-4 sm:grid-cols-2">
              <label className="block space-y-1.5 text-sm">
                <span className="font-medium">Price (₹)</span>
                <input type="number" min={0} inputMode="decimal" className={input} value={form.price} onChange={(e) => setForm({ ...form, price: e.target.value })} placeholder="500" />
                {errors.price && <span className="block text-xs text-destructive">{errors.price}</span>}
              </label>
              <label className="block space-y-1.5 text-sm">
                <span className="font-medium">Valid for (months)</span>
                <input type="number" min={1} max={120} step={1} className={input} value={form.months} onChange={(e) => setForm({ ...form, months: e.target.value })} />
                {errors.months && <span className="block text-xs text-destructive">{errors.months}</span>}
              </label>
            </div>
            <label className="block space-y-1.5 text-sm">
              <span className="font-medium">Description (optional)</span>
              <input className={input} value={form.description} maxLength={300} onChange={(e) => setForm({ ...form, description: e.target.value })} />
            </label>
            {editing !== "new" && <p className="text-xs text-muted-foreground">A new price applies to cards sold from now on. Cards already sold keep their amount.</p>}
            {errors.form && <p className="text-sm text-destructive">{errors.form}</p>}
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setEditing(null)} className="h-10 rounded-full px-4 text-sm font-medium hover:bg-muted">
                Cancel
              </button>
              <button type="submit" disabled={busy === "save"} className="inline-flex h-10 items-center gap-2 rounded-full bg-[#343C22] px-4 text-sm font-medium text-white hover:bg-[#4B5634] disabled:opacity-60">
                {busy === "save" && <Loader2 className="h-4 w-4 animate-spin" />}
                Save
              </button>
            </div>
          </form>
        </div>
      )}
    </ConsolePage>
  );
}
