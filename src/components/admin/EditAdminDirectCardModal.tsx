"use client";

import * as React from "react";
import { Eye, EyeOff, IndianRupee, KeyRound, Loader2, X } from "lucide-react";
import { FranchiseApiError, franchiseApi } from "@/lib/franchise/api";

export interface EditAdminDirectCardTarget {
  id: string;
  name: string;
  email: string;
  plan_price_paid?: number | null;
  plan_price_currency?: string;
}

/** "fee": correct the price paid. "login": change the customer's email and/or password. */
export type EditAdminDirectCardMode = "fee" | "login";

interface Props {
  card: EditAdminDirectCardTarget | null;
  mode: EditAdminDirectCardMode;
  onClose: () => void;
  onSaved: (message: string) => void;
}

const inputCls =
  "w-full h-10 rounded-xl border border-border bg-card px-3 text-sm text-foreground placeholder-zinc-400 focus:outline-none focus:border-zinc-400 focus:ring-1 focus:ring-zinc-300";

function Field({ label, error, hint, children }: { label: string; error?: string; hint?: string; children: React.ReactNode }) {
  return (
    <label className="block space-y-1">
      <span className="text-xs font-semibold text-[#52525B]">{label}</span>
      {children}
      {error ? <span className="block text-xs text-red-600">{error}</span> : hint ? <span className="block text-[11px] text-muted-foreground">{hint}</span> : null}
    </label>
  );
}

/**
 * Edits an Admin Direct Card: the fee paid (Accounts revenue follows the same sale, so nothing is
 * counted twice) or the customer's login (any change signs them out on every device).
 */
export function EditAdminDirectCardModal({ card, mode, onClose, onSaved }: Props) {
  const [amount, setAmount] = React.useState("");
  const [email, setEmail] = React.useState("");
  const [password, setPassword] = React.useState("");
  const [showPassword, setShowPassword] = React.useState(false);
  const [saving, setSaving] = React.useState(false);
  const [errors, setErrors] = React.useState<Record<string, string>>({});

  React.useEffect(() => {
    if (!card) return;
    setAmount(card.plan_price_paid != null ? String(Number(card.plan_price_paid)) : "");
    setEmail(card.email);
    setPassword("");
    setShowPassword(false);
    setErrors({});
  }, [card, mode]);

  React.useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape" && card && !saving) onClose();
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [card, saving, onClose]);

  if (!card) return null;
  const currency = card.plan_price_currency || "₹";
  const isFee = mode === "fee";

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    const errs: Record<string, string> = {};
    let body: Record<string, unknown>;
    if (isFee) {
      const n = Number(amount);
      if (amount.trim() === "" || !Number.isFinite(n) || n < 0) errs.amount = "Enter the amount paid (0 or more).";
      body = { amount: n };
    } else {
      const newEmail = email.trim().toLowerCase();
      const emailChanged = newEmail !== card!.email.toLowerCase();
      if (emailChanged && !/^\S+@\S+\.\S+$/.test(newEmail)) errs.email = "Enter a valid email.";
      if (password && password.length < 8) errs.password = "At least 8 characters.";
      if (!emailChanged && !password) errs.form = "Change the email or enter a new password.";
      body = {};
      if (emailChanged) body.email = newEmail;
      if (password) body.password = password;
    }
    if (Object.keys(errs).length) return setErrors(errs);

    setSaving(true);
    setErrors({});
    try {
      await franchiseApi(`admin/users/${card!.id}/${isFee ? "fee" : "credentials"}`, { method: "PATCH", body });
      onSaved(
        isFee
          ? `Fee for ${card!.name} updated to ${currency}${Number(amount).toLocaleString("en-IN")}. Accounts revenue updated.`
          : `Login details for ${card!.name} updated. They have been signed out on all devices.`
      );
    } catch (err) {
      if (err instanceof FranchiseApiError && Object.keys(err.fields).length) {
        const f = { ...err.fields };
        if (f.user) f.form = f.user;
        setErrors(f);
      } else {
        setErrors({ form: err instanceof Error ? err.message : "Couldn't save the changes." });
      }
    } finally {
      setSaving(false);
    }
  }

  const Icon = isFee ? IndianRupee : KeyRound;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="edit-adc-title"
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-zinc-900/60 backdrop-blur-sm"
      onClick={(e) => {
        if (e.target === e.currentTarget && !saving) onClose();
      }}
    >
      <form onSubmit={submit} className="relative w-full max-w-md max-h-[92vh] overflow-y-auto rounded-2xl border border-zinc-200 bg-white p-6 shadow-2xl space-y-5">
        <button
          type="button"
          onClick={onClose}
          disabled={saving}
          aria-label="Close"
          className="absolute right-4 top-4 rounded-lg p-1 text-zinc-400 hover:bg-zinc-100 hover:text-zinc-600"
        >
          <X className="h-4 w-4" />
        </button>

        <div className="space-y-1 pr-6">
          <h2 id="edit-adc-title" className="flex items-center gap-2 text-lg font-semibold text-foreground">
            <Icon className="h-5 w-5" /> {isFee ? "Edit fee" : "Edit login details"}
          </h2>
          <p className="text-xs text-muted-foreground leading-relaxed">
            {isFee
              ? `The amount ${card.name} paid for this card. Accounts revenue is corrected to match; if the card was renewed, only the latest payment changes.`
              : `${card.name} signs in with these details. Saving a change signs them out on every device, so they must sign in again.`}
          </p>
        </div>

        {isFee ? (
          <Field label={`Fee paid (${currency})`} error={errors.amount} hint="Enter 0 if the card was given free; it then counts as no revenue.">
            <input type="number" inputMode="decimal" min={0} step="0.01" className={inputCls} value={amount} onChange={(e) => setAmount(e.target.value)} autoFocus />
          </Field>
        ) : (
          <div className="space-y-4">
            <Field label="Login email" error={errors.email}>
              <input type="email" className={inputCls} value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="off" />
            </Field>
            <Field label="New password" error={errors.password} hint="Leave empty to keep the current password.">
              <div className="relative">
                <input
                  type={showPassword ? "text" : "password"}
                  className={`${inputCls} pr-10`}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="At least 8 characters"
                  autoComplete="new-password"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((s) => !s)}
                  aria-label={showPassword ? "Hide password" : "Show password"}
                  className="absolute right-1.5 top-1/2 flex h-7 w-7 -translate-y-1/2 items-center justify-center rounded-lg text-muted-foreground hover:bg-muted"
                >
                  {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
            </Field>
          </div>
        )}

        {errors.form && <p className="rounded-xl bg-[#FDECEC] px-3 py-2 text-sm text-red-600">{errors.form}</p>}

        <div className="flex justify-end gap-2">
          <button type="button" onClick={onClose} disabled={saving} className="h-10 px-4 rounded-xl border border-border text-sm font-semibold text-[#52525B] hover:bg-zinc-50">
            Cancel
          </button>
          <button type="submit" disabled={saving} className="inline-flex h-10 items-center gap-2 px-5 rounded-xl bg-[#343C22] text-sm font-semibold text-white hover:bg-[#4B5634] disabled:opacity-60">
            {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Icon className="h-4 w-4" />}
            Save
          </button>
        </div>
      </form>
    </div>
  );
}
