"use client";

import * as React from "react";
import { Check, CheckCircle2, Copy, Globe, Loader2, RefreshCw, Trash2, TriangleAlert } from "lucide-react";
import { franchiseDomainApi, type DnsInstructions } from "@/lib/api/agent-site";
import type { PartnerSiteOwner } from "@/lib/partner/types";
import { cn } from "@/lib/utils";

/**
 * Franchise owner: connect their own domain (yourbrand.in) to the landing page.
 * Save → add the DNS records → "Check DNS". It goes live as soon as the domain points at us;
 * then the landing page is at the root and the franchise's cards at {domain}/name.
 */
export function FranchiseDomainConnect({
  site,
  dns,
  onSite,
}: {
  site: PartnerSiteOwner;
  dns: DnsInstructions | null;
  onSite: (site: PartnerSiteOwner, dns?: DnsInstructions) => void;
}) {
  const [value, setValue] = React.useState(site.domain ?? "");
  const [busy, setBusy] = React.useState<null | "save" | "check" | "remove">(null);
  const [error, setError] = React.useState<string | null>(null);
  const [editing, setEditing] = React.useState(!site.domain);
  React.useEffect(() => {
    setValue(site.domain ?? "");
    setEditing(!site.domain);
  }, [site.domain]);

  const run = async (kind: "save" | "check" | "remove", fn: () => Promise<{ site: PartnerSiteOwner; dns: DnsInstructions }>) => {
    setBusy(kind);
    setError(null);
    try {
      const r = await fn();
      onSite(r.site, r.dns);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Something went wrong. Please try again.");
    } finally {
      setBusy(null);
    }
  };

  const clean = value.trim().toLowerCase().replace(/^https?:\/\//, "").replace(/\/.*$/, "");
  const status = site.domain_status;
  const live = Boolean(site.domain) && status === "active";

  return (
    <div className="rounded-2xl border border-border bg-card p-4">
      <div className="flex items-start gap-3">
        <span className={cn("flex h-9 w-9 shrink-0 items-center justify-center rounded-xl", live ? "bg-[#DCFCE7] text-[#15803D]" : "bg-[#EFECFD] text-[#5B3FE4]")}>
          <Globe className="h-[18px] w-[18px]" aria-hidden="true" />
        </span>
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <p className="text-sm font-semibold text-foreground">Your own domain</p>
            {site.domain && (
              <span
                className={cn(
                  "rounded-full px-2 py-0.5 text-[11px] font-semibold",
                  live && "bg-[#DCFCE7] text-[#166534]",
                  status === "pending" && "bg-[#FEF3C7] text-[#92400E]",
                  status === "failed" && "bg-[#FEE2E2] text-[#991B1B]"
                )}
              >
                {live ? "Live" : status === "failed" ? "Not pointing here yet" : "Waiting for DNS"}
              </span>
            )}
          </div>
          <p className="text-[13px] text-muted-foreground">
            {live
              ? `Your landing page is at ${site.domain} and your customers’ cards at ${site.domain}/name. Their “Made with” link points here.`
              : "Use a domain you own, like yourbrand.in, for your landing page and your customers’ cards."}
          </p>
        </div>
      </div>

      {/* Enter / change the domain */}
      {editing ? (
        <form
          className="mt-4 flex flex-col gap-2 sm:flex-row"
          onSubmit={(e) => {
            e.preventDefault();
            if (clean) void run("save", () => franchiseDomainApi.set(clean));
          }}
        >
          <label htmlFor="fr-domain" className="sr-only">Domain</label>
          <input
            id="fr-domain"
            value={value}
            onChange={(e) => setValue(e.target.value)}
            placeholder="yourbrand.in"
            autoComplete="off"
            spellCheck={false}
            className="h-11 min-w-0 flex-1 rounded-xl border border-input bg-card px-3 text-sm outline-none focus:border-[#5B3FE4] focus:ring-4 focus:ring-[#5B3FE4]/15"
          />
          <div className="flex gap-2">
            <button
              type="submit"
              disabled={!clean || busy !== null}
              className="inline-flex h-11 flex-1 items-center justify-center gap-1.5 rounded-xl bg-[#18181B] px-4 text-sm font-semibold text-white hover:bg-[#27272A] disabled:opacity-40 sm:flex-none"
            >
              {busy === "save" && <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />}
              {site.domain ? "Save" : "Connect domain"}
            </button>
            {site.domain && (
              <button type="button" onClick={() => setEditing(false)} className="inline-flex h-11 items-center rounded-xl border border-input px-4 text-sm font-semibold text-foreground hover:bg-muted">
                Cancel
              </button>
            )}
          </div>
        </form>
      ) : (
        <div className="mt-4 flex flex-wrap items-center justify-between gap-2 rounded-xl bg-muted/60 px-3 py-2.5">
          <span className="truncate font-mono text-sm font-semibold text-foreground">{site.domain}</span>
          <span className="flex gap-1.5">
            <button type="button" onClick={() => setEditing(true)} className="inline-flex h-8 items-center rounded-lg px-2.5 text-[13px] font-semibold text-foreground hover:bg-white">
              Change
            </button>
            <button
              type="button"
              disabled={busy !== null}
              onClick={() => {
                if (window.confirm(`Disconnect ${site.domain}? Your page and cards go back to the Tapwo address.`)) void run("remove", franchiseDomainApi.remove);
              }}
              className="inline-flex h-8 items-center gap-1 rounded-lg px-2.5 text-[13px] font-semibold text-destructive hover:bg-[#FDECEC] disabled:opacity-40"
            >
              {busy === "remove" ? <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" /> : <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />}
              Remove
            </button>
          </span>
        </div>
      )}

      {/* DNS steps until it's live */}
      {site.domain && !live && !editing && (
        <div className="mt-4 space-y-3">
          <p className="text-[13px] font-semibold text-foreground">Add these records at your domain provider (GoDaddy, Hostinger, …):</p>
          <div className="overflow-hidden rounded-xl border border-border">
            <table className="w-full text-left text-[13px]">
              <thead className="bg-muted/60 text-[11px] uppercase tracking-wide text-muted-foreground">
                <tr>
                  <th className="px-3 py-2 font-semibold">Type</th>
                  <th className="px-3 py-2 font-semibold">Name</th>
                  <th className="px-3 py-2 font-semibold">Value</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {(dns?.a_records ?? []).map((ip) => (
                  <DnsRow key={ip} type="A" name="@" value={ip} />
                ))}
                {dns?.cname_target && <DnsRow type="CNAME" name="www" value={dns.cname_target} />}
                {!dns?.a_records?.length && !dns?.cname_target && (
                  <tr>
                    <td colSpan={3} className="px-3 py-3 text-muted-foreground">DNS details aren&apos;t set up on the server yet. Contact the Tapwo team.</td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>

          {status === "failed" && site.domain_error && (
            <p className="flex items-start gap-2 rounded-xl bg-[#FEF2F2] px-3 py-2.5 text-[13px] text-[#991B1B]">
              <TriangleAlert className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
              {site.domain_error}
            </p>
          )}

          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              disabled={busy !== null}
              onClick={() => void run("check", franchiseDomainApi.check)}
              className="inline-flex h-10 items-center gap-1.5 rounded-xl bg-[#18181B] px-4 text-sm font-semibold text-white hover:bg-[#27272A] disabled:opacity-40"
            >
              {busy === "check" ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> : <RefreshCw className="h-4 w-4" aria-hidden="true" />}
              Check DNS
            </button>
            <span className="text-xs text-muted-foreground">DNS changes can take up to an hour to show up.</span>
          </div>
        </div>
      )}

      {live && (
        <p className="mt-3 flex items-center gap-1.5 text-[13px] font-medium text-[#15803D]">
          <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
          Connected{site.domain_activated_at ? ` on ${new Date(site.domain_activated_at).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" })}` : ""}.
        </p>
      )}

      {error && (
        <p role="alert" className="mt-3 text-[13px] font-medium text-destructive">
          {error}
        </p>
      )}
    </div>
  );
}

function DnsRow({ type, name, value }: { type: string; name: string; value: string }) {
  const [copied, setCopied] = React.useState(false);
  return (
    <tr>
      <td className="px-3 py-2 font-semibold text-foreground">{type}</td>
      <td className="px-3 py-2 font-mono text-foreground">{name}</td>
      <td className="px-3 py-2">
        <span className="flex items-center justify-between gap-2">
          <span className="truncate font-mono text-foreground">{value}</span>
          <button
            type="button"
            aria-label={`Copy ${value}`}
            onClick={() => {
              void navigator.clipboard.writeText(value).then(() => {
                setCopied(true);
                setTimeout(() => setCopied(false), 1500);
              });
            }}
            className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-md text-muted-foreground hover:bg-muted hover:text-foreground"
          >
            {copied ? <Check className="h-3.5 w-3.5 text-[#15803D]" aria-hidden="true" /> : <Copy className="h-3.5 w-3.5" aria-hidden="true" />}
          </button>
        </span>
      </td>
    </tr>
  );
}
