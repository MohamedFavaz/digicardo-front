"use client";
import { useCallback, useEffect, useState } from "react";
import { Loader2, Package, Pencil, Plus, Trash2, X } from "lucide-react";
import { ConsolePage, DataTable, EmptyState, PageHeader, Panel, StatusPill } from "@/components/console/ui";
import { FranchisePackageSummary } from "@/components/admin/FranchisePackageSummary";
import type { FranchisePackage } from "@/components/admin/FranchisePackagesPanel";
import { FranchiseApiError, franchiseApi, rupees } from "@/lib/franchise/api";

const input = "h-10 w-full rounded-xl border border-border bg-white px-3 text-sm focus:outline-none focus:ring-2 focus:ring-[#343C22]/20";
const EMPTY = { name: "", price: "", card_credits: "", description: "" };

/** Admin: one-time card-credit packages sold to franchises (e.g. ₹25,000 for 200 cards). */
export default function FranchisePackagesPage() {
  const [rows, setRows] = useState<FranchisePackage[] | null>(null);
  const [editing, setEditing] = useState<FranchisePackage | "new" | null>(null);
  const [form, setForm] = useState(EMPTY);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState("");
  const [version, setVersion] = useState(0);

  const load = useCallback(() => {
    franchiseApi<FranchisePackage[]>("admin/franchise-packages")
      .then((r) => setRows(r.data))
      .catch((e) => setErrors({ page: e.message }));
  }, []);
  useEffect(load, [load]);

  function open(p: FranchisePackage | "new") {
    setErrors({});
    setEditing(p);
    setForm(p === "new" ? EMPTY : { name: p.name, price: String(Number(p.price)), card_credits: String(p.card_credits), description: p.description ?? "" });
  }

  async function save(e: React.FormEvent) {
    e.preventDefault();
    const errs: Record<string, string> = {};
    if (form.name.trim().length < 2) errs.name = "Give the package a name.";
    if (form.price === "" || Number(form.price) < 0) errs.price = "Enter the price (0 or more).";
    if (!Number.isInteger(Number(form.card_credits)) || Number(form.card_credits) < 1) errs.card_credits = "At least 1 card credit.";
    if (Object.keys(errs).length) return setErrors(errs);

    setBusy("save");
    setErrors({});
    const body = { name: form.name.trim(), price: Number(form.price), card_credits: Number(form.card_credits), description: form.description.trim() || null };
    try {
      if (editing === "new") await franchiseApi("admin/franchise-packages", { method: "POST", body });
      else if (editing) await franchiseApi(`admin/franchise-packages/${editing.id}`, { method: "PUT", body });
      setEditing(null);
      load();
    } catch (err) {
      setErrors(err instanceof FranchiseApiError && Object.keys(err.fields).length ? err.fields : { form: err instanceof Error ? err.message : "Couldn't save." });
    } finally {
      setBusy("");
    }
  }

  async function toggle(p: FranchisePackage) {
    setBusy(p.id);
    try {
      await franchiseApi(`admin/franchise-packages/${p.id}`, { method: "PUT", body: { is_active: !p.is_active } });
      load();
    } catch (e) {
      setErrors({ page: e instanceof Error ? e.message : "Couldn't update." });
    } finally {
      setBusy("");
    }
  }

  async function remove(p: FranchisePackage) {
    if (!confirm(`Delete ${p.name}?`)) return;
    setBusy(p.id);
    try {
      await franchiseApi(`admin/franchise-packages/${p.id}`, { method: "DELETE" });
      load();
      setVersion((v) => v + 1);
    } catch (err) {
      setErrors({ page: err instanceof FranchiseApiError ? err.fields.package || err.message : "Couldn't delete." });
    } finally {
      setBusy("");
    }
  }

  return (
    <ConsolePage>
      <PageHeader
        title="Franchise packages"
        description="One-time packages of card credits you sell to franchises. Sell one from a franchise's page; it counts as revenue when the franchise pays."
        actions={
          <button type="button" onClick={() => open("new")} className="inline-flex h-10 items-center gap-2 rounded-full bg-[#343C22] px-4 text-sm font-medium text-white hover:bg-[#4B5634]">
            <Plus className="h-4 w-4" /> New package
          </button>
        }
      />

      {errors.page && <p className="rounded-xl bg-[#FDECEC] px-4 py-3 text-sm text-destructive">{errors.page}</p>}

      <FranchisePackageSummary refreshKey={version} />

      <Panel title="Packages">
        {!rows ? (
          <div className="flex justify-center py-12">
            <Loader2 className="h-5 w-5 animate-spin text-muted-foreground" aria-label="Loading" />
          </div>
        ) : rows.length === 0 ? (
          <EmptyState icon={Package} title="No packages yet" text="Create a package, e.g. ₹25,000 for 200 card credits." />
        ) : (
          <DataTable head={["Package", "Price", "Card credits", "Price per card", "Sold", "Status", ""]}>
            {rows.map((p) => (
              <tr key={p.id}>
                <td className="px-5 py-3">
                  <span className="font-medium">{p.name}</span>
                  {p.description && <p className="text-xs text-muted-foreground">{p.description}</p>}
                </td>
                <td className="whitespace-nowrap px-5 py-3">{rupees(p.price)}</td>
                <td className="px-5 py-3">{p.card_credits.toLocaleString("en-IN")}</td>
                <td className="whitespace-nowrap px-5 py-3 text-muted-foreground">{rupees(Math.round((Number(p.price) / p.card_credits) * 100) / 100)}</td>
                <td className="px-5 py-3">{p.purchases_count ?? 0}</td>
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
                  {(p.purchases_count ?? 0) === 0 && (
                    <button type="button" disabled={busy === p.id} onClick={() => void remove(p)} aria-label={`Delete ${p.name}`} className="ml-1 inline-flex h-8 w-8 items-center justify-center rounded-full text-destructive hover:bg-[#FDECEC] disabled:opacity-60">
                      <Trash2 className="h-4 w-4" />
                    </button>
                  )}
                </td>
              </tr>
            ))}
          </DataTable>
        )}
      </Panel>

      {editing && (
        <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/40 sm:items-center sm:p-4" role="dialog" aria-modal="true" aria-label={editing === "new" ? "New package" : "Edit package"} onClick={() => setEditing(null)}>
          <form onSubmit={save} onClick={(e) => e.stopPropagation()} className="max-h-[92vh] w-full space-y-4 overflow-y-auto rounded-t-3xl bg-[#FBFBF8] p-5 shadow-xl sm:max-w-md sm:rounded-3xl sm:p-6">
            <div className="flex items-center justify-between">
              <h2 className="text-xl font-normal">{editing === "new" ? "New package" : "Edit package"}</h2>
              <button type="button" onClick={() => setEditing(null)} aria-label="Close" className="rounded-full p-1.5 text-muted-foreground hover:bg-muted">
                <X className="h-5 w-5" />
              </button>
            </div>
            <label className="block space-y-1.5 text-sm">
              <span className="font-medium">Name</span>
              <input className={input} value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} placeholder="e.g. Starter 200" autoFocus />
              {errors.name && <span className="block text-xs text-destructive">{errors.name}</span>}
            </label>
            <div className="grid gap-4 sm:grid-cols-2">
              <label className="block space-y-1.5 text-sm">
                <span className="font-medium">Price (₹)</span>
                <input type="number" min={0} inputMode="decimal" className={input} value={form.price} onChange={(e) => setForm({ ...form, price: e.target.value })} placeholder="25000" />
                {errors.price && <span className="block text-xs text-destructive">{errors.price}</span>}
              </label>
              <label className="block space-y-1.5 text-sm">
                <span className="font-medium">Card credits</span>
                <input type="number" min={1} step={1} className={input} value={form.card_credits} onChange={(e) => setForm({ ...form, card_credits: e.target.value })} placeholder="200" />
                {errors.card_credits && <span className="block text-xs text-destructive">{errors.card_credits}</span>}
              </label>
            </div>
            <label className="block space-y-1.5 text-sm">
              <span className="font-medium">Description (optional)</span>
              <input className={input} value={form.description} maxLength={500} onChange={(e) => setForm({ ...form, description: e.target.value })} />
            </label>
            {editing !== "new" && <p className="text-xs text-muted-foreground">Changes apply to future sales. Franchises that already bought this package keep what they bought.</p>}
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
