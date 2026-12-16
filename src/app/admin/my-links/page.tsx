"use client";
import { useEffect, useState, useCallback } from "react";
import Link from "next/link";
import {
  Link2,
  ExternalLink,
  Search,
  Trash2,
  UserPlus,
  CheckCircle2,
  ShieldAlert,
  AtSign,
  ChevronLeft,
  ChevronRight,
  LogIn,
  KeyRound,
  Loader2,
  ArrowRight,
  MoreVertical,
  Repeat2,
  IndianRupee,
} from "lucide-react";
import { ConvertCardModal, ConvertCardTarget } from "@/components/admin/ConvertCardModal";
import { EditAdminDirectCardModal, EditAdminDirectCardMode, EditAdminDirectCardTarget } from "@/components/admin/EditAdminDirectCardModal";
import { DeleteUserModal, DeleteUserTarget } from "@/components/admin/DeleteUserModal";
import { adminImpersonate } from "@/lib/admin/impersonate";
import { ChangeUsernameDialog } from "@/components/shared/ChangeUsernameDialog";
import { usernameApi } from "@/lib/api/username";

interface User {
  id: string;
  name: string;
  email: string;
  username?: string;
  profile_id?: string;
  status: string;
  role: string;
  /** Set when an agent or franchise made this customer — those are impersonated from their panel. */
  agent_id?: string | null;
  mobile?: string | null;
  expires_at?: string;
  validity_label?: string;
  plan_price_paid?: number;
  created_at: string;
  plan_price_currency?: string;
}

/** Admin impersonates only customers the admin made — not agents, franchises or their customers. */
function canImpersonate(u: User): boolean {
  return u.role === "user" && !u.agent_id;
}

interface Pagination {
  current_page: number;
  last_page: number;
  total: number;
  per_page: number;
}

const FILTERS = [
  { key: "all", label: "All" },
  { key: "active", label: "Active" },
  { key: "suspended", label: "Suspended" },
  { key: "expiring", label: "Expiring" },
  { key: "expired", label: "Expired" },
];

function formatDate(dateStr?: string) {
  if (!dateStr) return "—";
  const d = new Date(dateStr);
  if (isNaN(d.getTime())) return "—";
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function daysUntil(iso: string) {
  const diff = new Date(iso).getTime() - Date.now();
  return Math.ceil(diff / (1000 * 60 * 60 * 24));
}

export default function MyLinksPage() {
  const [users, setUsers] = useState<User[]>([]);
  const [renaming, setRenaming] = useState<User | null>(null);
  const [pagination, setPagination] = useState<Pagination | null>(null);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState("all");
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const [toggling, setToggling] = useState<string | null>(null);

  // Delete modal state
  const [deleteTarget, setDeleteTarget] = useState<DeleteUserTarget | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);
  const [actionFeedback, setActionFeedback] = useState<string | null>(null);
  const [impersonatingId, setImpersonatingId] = useState<string | null>(null);
  const [openMenuId, setOpenMenuId] = useState<string | null>(null);
  // Screen position of the open row menu: fixed so the table's scroll box can't clip it.
  const [menuPos, setMenuPos] = useState<{ top?: number; bottom?: number; right: number } | null>(null);
  const [converting, setConverting] = useState<ConvertCardTarget | null>(null);
  const [editing, setEditing] = useState<{ card: EditAdminDirectCardTarget; mode: EditAdminDirectCardMode } | null>(null);

  // Close dropdown on click outside
  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (!(e.target as HTMLElement).closest(".row-action-menu")) {
        setOpenMenuId(null);
      }
    };
    // The menu is fixed on screen, so close it when the page or table scrolls.
    const close = () => setOpenMenuId(null);
    if (openMenuId) {
      document.addEventListener("click", handleClickOutside);
      window.addEventListener("scroll", close, true);
      window.addEventListener("resize", close);
      return () => {
        document.removeEventListener("click", handleClickOutside);
        window.removeEventListener("scroll", close, true);
        window.removeEventListener("resize", close);
      };
    }
  }, [openMenuId]);

  const fetchUsers = useCallback(async () => {
    setLoading(true);
    try {
      // Only cards the admin made; agent/franchise cards are managed from their panels.
      const params = new URLSearchParams({ per_page: "20", page: String(page), made_by: "admin" });
      if (filter !== "all") params.set("filter", filter);
      if (search.trim()) params.set("search", search.trim());
      const r = await fetch(`/api/bff/v1/admin/users?${params}`, { credentials: "include" });
      const j = await r.json();
      const items = (j?.data?.items || []).map((u: Record<string, unknown>) => ({
        ...u,
        username: (u.profile as Record<string, unknown>)?.username,
        profile_id: (u.profile as Record<string, unknown>)?.id,
      }));
      setUsers(items);
      setPagination(j?.data?.pagination || null);
    } catch (err) {
      console.error("Failed to load users:", err);
    } finally {
      setLoading(false);
    }
  }, [filter, search, page]);

  useEffect(() => {
    fetchUsers();
  }, [fetchUsers]);

  async function toggleSuspend(user: User) {
    const isActive = user.status === "active";
    setToggling(user.id);
    try {
      const res = await fetch(`/api/bff/v1/admin/users/${user.id}/status`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({ status: isActive ? "suspended" : "active" }),
      });
      if (res.ok) {
        const nextStatus = isActive ? "suspended" : "active";
        setUsers(prev => prev.map(u => (u.id === user.id ? { ...u, status: nextStatus } : u)));
        setActionFeedback(
          nextStatus === "suspended"
            ? `User "${user.name}" and public profile link /${user.username || ""} have been suspended on the web.`
            : `User "${user.name}" and public profile link /${user.username || ""} have been reactivated on the web.`
        );
        setTimeout(() => setActionFeedback(null), 5000);
      }
    } catch (err) {
      console.error(err);
    } finally {
      setToggling(null);
    }
  }

  async function handleConfirmDelete() {
    if (!deleteTarget) return;
    setDeleting(true);
    setDeleteError(null);
    try {
      const res = await fetch(`/api/bff/v1/admin/users/${deleteTarget.id}`, {
        method: "DELETE",
        credentials: "include",
      });
      const json = await res.json();
      if (!res.ok) {
        if (res.status === 404) {
          // User was already deleted from the system
          setUsers(prev => prev.filter(u => u.id !== deleteTarget.id));
          setActionFeedback(`User ${deleteTarget.name} has already been deleted.`);
          setTimeout(() => setActionFeedback(null), 5000);
          setDeleteTarget(null);
          return;
        }
        setDeleteError(json?.error?.message || "Failed to permanently delete user.");
        return;
      }
      setUsers(prev => prev.filter(u => u.id !== deleteTarget.id));
      setActionFeedback(
        `User ${deleteTarget.name} (${deleteTarget.email}) and profile link have been permanently deleted from database and web.`
      );
      setTimeout(() => setActionFeedback(null), 5000);
      setDeleteTarget(null);
    } catch {
      setDeleteError("Network error. Please try again.");
    } finally {
      setDeleting(false);
    }
  }

  async function handleImpersonate(user: User) {
    if (impersonatingId) return;
    setImpersonatingId(user.id);
    try {
      setActionFeedback(`Opening "${user.name}"'s account…`);
      await adminImpersonate(user.id);
    } catch (err) {
      setActionFeedback(err instanceof Error ? err.message : "Couldn't open this customer's account.");
      setTimeout(() => setActionFeedback(null), 5000);
    } finally {
      setImpersonatingId(null);
    }
  }

  return (
    <div suppressHydrationWarning className="mx-auto w-full max-w-7xl space-y-6 px-4 py-6 sm:px-6 lg:px-8 lg:py-8">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-3">
            <h1 className="text-2xl font-semibold tracking-tight text-foreground">Admin Direct Cards</h1>
            {pagination && (
              <span className="px-2.5 py-0.5 rounded-full text-xs font-semibold bg-zinc-100 text-[#52525B] border border-border">
                {pagination.total} Profiles
              </span>
            )}
          </div>
          <p className="text-muted-foreground text-xs mt-1 leading-relaxed font-medium">
            Cards created directly by admin. Monitor public profile links, verify subscriptions, and manage account status.
          </p>
        </div>
        <div className="flex items-center gap-2.5">
          <Link
            href="/admin/cards/create"
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-primary hover:bg-primary/90 text-white text-sm font-semibold transition-all shadow-xs cursor-pointer"
          >
            <UserPlus className="w-4 h-4" />
            <span>Create Admin Direct Card</span>
          </Link>
        </div>
      </div>

      {/* Action feedback */}
      {actionFeedback && (
        <div className="p-3.5 rounded-xl bg-emerald-50 border border-emerald-200/80 text-emerald-800 text-xs font-semibold flex items-center justify-between animate-in fade-in">
          <div className="flex items-center gap-2.5">
            <CheckCircle2 className="w-4 h-4 text-emerald-600 flex-shrink-0" />
            <span>{actionFeedback}</span>
          </div>
          <button onClick={() => setActionFeedback(null)} className="text-emerald-700 hover:opacity-80 font-semibold ml-2 cursor-pointer">
            ✕
          </button>
        </div>
      )}

      {/* Filter & Search Bar */}
      <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-4">
        <div className="flex items-center gap-1.5 flex-wrap">
          {FILTERS.map(f => (
            <button
              key={f.key}
              onClick={() => {
                setFilter(f.key);
                setPage(1);
              }}
              className={`px-4 py-1.5 rounded-full text-xs transition-all cursor-pointer ${filter === f.key
                ? "bg-primary text-white font-semibold"
                : "text-muted-foreground hover:text-foreground hover:bg-zinc-100 font-medium"
                }`}
            >
              {f.label}
            </button>
          ))}
        </div>

        <div className="relative sm:w-80">
          <Search className="w-4 h-4 text-muted-foreground absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            value={search}
            onChange={e => {
              setSearch(e.target.value);
              setPage(1);
            }}
            placeholder="Search name, email, or handle…"
            className="w-full h-9 pl-9 pr-4 rounded-full border border-border bg-card text-xs text-[#52525B] placeholder-zinc-400 focus:outline-none focus:border-zinc-400 focus:ring-1 focus:ring-zinc-300 transition-all"
          />
        </div>
      </div>

      {/* Links Table */}
      <div className="bg-card border border-border rounded-2xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left">
            <thead>
              <tr className="border-b border-border bg-card">
                <th className="px-6 py-4 text-xs font-semibold text-muted-foreground capitalize">User</th>
                <th className="px-6 py-4 text-xs font-semibold text-muted-foreground capitalize">Profile Link</th>
                <th className="px-6 py-4 text-xs font-semibold text-muted-foreground capitalize">Validity</th>
                <th className="px-6 py-4 text-xs font-semibold text-muted-foreground capitalize">Fee</th>
                <th className="px-6 py-4 text-xs font-semibold text-muted-foreground capitalize">Status</th>
                <th className="px-6 py-4 text-xs font-semibold text-muted-foreground capitalize text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border text-xs">
              {loading ? (
                [1, 2, 3, 4, 5].map(i => (
                  <tr key={i}>
                    <td colSpan={6} className="px-5 py-4">
                      <div className="h-5 bg-zinc-100 rounded-lg animate-pulse" />
                    </td>
                  </tr>
                ))
              ) : users.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-5 py-16 text-center text-muted-foreground">
                    <Link2 className="w-8 h-8 text-zinc-300 mx-auto mb-2" />
                    <p className="font-semibold text-[#52525B]">No profile links found</p>
                    <p className="text-xs text-muted-foreground mt-0.5">Try choosing another filter or search keyword.</p>
                  </td>
                </tr>
              ) : (
                users.map((u) => {
                  const expired = u.expires_at ? new Date(u.expires_at) < new Date() : false;
                  const expiringIn = u.expires_at && !expired ? daysUntil(u.expires_at) : null;
                  const expiringSoon = expiringIn !== null && expiringIn <= 7;
                  const isSuspended = u.status === "suspended";
                  const initial = u.name.charAt(0).toUpperCase();

                  return (
                    <tr
                      key={u.id}
                      className={`hover:bg-[#FAF8F5]/80 transition-colors ${expired ? "bg-red-50/20" : expiringSoon ? "bg-amber-50/20" : ""
                        }`}
                    >
                      {/* User Account */}
                      <td className="px-5 py-3.5 min-w-[200px]">
                        <div className="flex items-center gap-3">
                          <div className="w-8 h-8 rounded-xl bg-zinc-100 text-[#52525B] font-semibold flex items-center justify-center text-xs flex-shrink-0">
                            {initial}
                          </div>
                          <div className="min-w-0">
                            <p className="font-semibold text-foreground truncate">{u.name}</p>
                            <p className="text-xs text-muted-foreground truncate">{u.email}</p>
                          </div>
                        </div>
                      </td>

                      {/* Public Profile Link */}
                      <td className="px-5 py-3.5">
                        {u.username ? (
                          <div className="flex flex-col gap-1.5">
                            <div className="flex items-center gap-2 flex-wrap">
                              <a
                                href={`/${u.username}`}
                                target="_blank"
                                rel="noopener noreferrer"
                                className={`inline-flex items-center gap-1 font-mono font-semibold text-xs transition-colors ${isSuspended
                                  ? "text-muted-foreground line-through hover:text-[#52525B]"
                                  : "text-primary hover:underline"
                                  }`}
                              >
                                <span>tapwo.in/{u.username}</span>
                                <ExternalLink className="w-3 h-3" />
                              </a>
                              <button
                                type="button"
                                onClick={() => setRenaming(u)}
                                className="inline-flex items-center gap-1 rounded-md px-1.5 py-0.5 text-xs font-medium text-muted-foreground hover:bg-muted hover:text-foreground"
                                title="Change Admin Direct Card address"
                              >
                                <AtSign className="w-3 h-3" /> Edit
                              </button>
                              {isSuspended && (
                                <span className="px-2 py-0.5 rounded-md text-xs font-semibold bg-amber-50 text-amber-800 border border-amber-200">
                                  Link Suspended
                                </span>
                              )}
                            </div>

                            {/* Direct Studio Login Shortcut */}
                            {canImpersonate(u) && (
                              <button
                                type="button"
                                onClick={() => handleImpersonate(u)}
                                disabled={impersonatingId === u.id || deleting}
                                title="Direct login to this user's studio without credentials"
                                className="inline-flex items-center gap-1 text-xs font-semibold text-primary hover:text-[#4A32C0] w-fit transition-colors group cursor-pointer"
                              >
                                {impersonatingId === u.id ? (
                                  <>
                                    <Loader2 className="w-3 h-3 animate-spin text-primary" />
                                    <span className="text-primary">Opening…</span>
                                  </>
                                ) : (
                                  <>
                                    <KeyRound className="w-3 h-3 text-primary group-hover:scale-110 transition-transform" />
                                    <span>Impersonate</span>
                                    <ArrowRight className="w-2.5 h-2.5 opacity-60 group-hover:translate-x-0.5 transition-transform" />
                                  </>
                                )}
                              </button>
                            )}
                          </div>
                        ) : (
                          <div className="flex flex-col gap-1">
                            <span className="text-muted-foreground italic text-xs">No handle set</span>
                            {canImpersonate(u) && (
                              <button
                                type="button"
                                onClick={() => handleImpersonate(u)}
                                disabled={impersonatingId === u.id || deleting}
                                className="inline-flex items-center gap-1 text-xs font-semibold text-primary hover:text-[#4A32C0] w-fit cursor-pointer"
                              >
                                {impersonatingId === u.id ? (
                                  <Loader2 className="w-3 h-3 animate-spin" />
                                ) : (
                                  <LogIn className="w-3 h-3" />
                                )}
                                <span>Impersonate</span>
                              </button>
                            )}
                          </div>
                        )}
                      </td>

                      {/* Plan & Expiration */}
                      <td className="px-5 py-3.5">
                        <p className="font-semibold text-[#52525B]">{u.validity_label || "Standard"}</p>
                        {u.expires_at ? (
                          expired ? (
                            <span className="px-2 py-0.5 rounded-md text-xs font-semibold bg-red-50 text-red-700 border border-red-200 mt-1 inline-block">
                              Expired
                            </span>
                          ) : expiringIn !== null && expiringIn <= 30 ? (
                            <span
                              className={`text-xs font-semibold mt-0.5 block ${expiringSoon ? "text-amber-600" : "text-muted-foreground"
                                }`}
                            >
                              {expiringIn} day{expiringIn === 1 ? "" : "s"} left
                            </span>
                          ) : (
                            <span className="text-xs text-muted-foreground mt-0.5 block">
                              {formatDate(u.expires_at)}
                            </span>
                          )
                        ) : (
                          <span className="text-xs text-muted-foreground">No expiration</span>
                        )}
                      </td>

                      {/* Price Paid */}
                      <td className="px-5 py-3.5">
                        <span className="font-semibold text-[#52525B]">
                          {u.plan_price_paid != null
                            ? `${u.plan_price_currency || "₹"}${Number(u.plan_price_paid).toFixed(0)}`
                            : "—"}
                        </span>
                      </td>

                      {/* Status */}
                      <td className="px-5 py-3.5">
                        <span
                          className={`px-2.5 py-0.5 rounded-full text-xs font-semibold inline-flex items-center gap-1.5 ${isSuspended
                            ? "bg-amber-50 text-amber-800 border border-amber-200"
                            : "bg-emerald-50 text-emerald-700 border border-emerald-200"
                            }`}
                        >
                          <span className={`w-1.5 h-1.5 rounded-full ${isSuspended ? "bg-amber-500" : "bg-emerald-500"}`} />
                          <span>{isSuspended ? "Suspended" : "Active"}</span>
                        </span>
                      </td>

                      {/* Actions */}
                      <td className="px-5 py-3.5 text-right">
                        <div className="flex items-center justify-end gap-2 row-action-menu relative">
                          {/* Direct Login as User (Primary Quick Action) */}
                          {canImpersonate(u) && (
                            <button
                              onClick={() => handleImpersonate(u)}
                              disabled={impersonatingId === u.id || deleting || toggling === u.id}
                              title="Direct Login to User Studio without credentials"
                              className="px-3 py-1.5 rounded-xl text-xs font-semibold transition-all border border-border bg-card text-[#52525B] hover:bg-muted/50 hover:text-black disabled:opacity-50 flex items-center gap-1.5 cursor-pointer group"
                            >
                              {impersonatingId === u.id ? (
                                <>
                                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                                  <span>Entering...</span>
                                </>
                              ) : (
                                <>
                                  <LogIn className="w-3.5 h-3.5 text-[#52525B] group-hover:text-black transition-colors" />
                                  <span>Impersonate</span>
                                </>
                              )}
                            </button>
                          )}

                          {/* 3-Dot More Actions Menu (Suspend & Delete) */}
                          <div className="relative">
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                const r = e.currentTarget.getBoundingClientRect();
                                const right = window.innerWidth - r.right;
                                // Open upwards only when there isn't room below.
                                setMenuPos(
                                  window.innerHeight - r.bottom < 300
                                    ? { bottom: window.innerHeight - r.top + 6, right }
                                    : { top: r.bottom + 6, right }
                                );
                                setOpenMenuId(openMenuId === u.id ? null : u.id);
                              }}
                              title="More profile actions"
                              className={`w-8 h-8 rounded-xl flex items-center justify-center transition-all cursor-pointer border ${openMenuId === u.id
                                ? "bg-zinc-100 text-foreground border-zinc-300"
                                : "text-muted-foreground hover:text-foreground hover:bg-zinc-100 border-border"
                                }`}
                            >
                              <MoreVertical className="w-4 h-4" />
                            </button>

                            {openMenuId === u.id && menuPos && (
                              <div
                                style={menuPos}
                                className="fixed z-50 w-60 bg-card rounded-2xl border border-border shadow-xl py-1.5 text-left text-xs select-none"
                              >
                                {/* Suspend / Reactivate Profile Link */}
                                <button
                                  type="button"
                                  onClick={() => {
                                    setOpenMenuId(null);
                                    toggleSuspend(u);
                                  }}
                                  disabled={toggling === u.id || deleting || impersonatingId === u.id}
                                  className={`w-full px-3.5 py-2.5 flex items-center gap-2.5 transition-colors cursor-pointer font-semibold ${isSuspended
                                    ? "text-emerald-700 hover:bg-emerald-50"
                                    : "text-amber-700 hover:bg-amber-50"
                                    }`}
                                >
                                  {isSuspended ? (
                                    <>
                                      <CheckCircle2 className="w-4 h-4 text-emerald-600 flex-shrink-0" />
                                      <span>Reactivate Profile Link</span>
                                    </>
                                  ) : (
                                    <>
                                      <ShieldAlert className="w-4 h-4 text-amber-600 flex-shrink-0" />
                                      <span>Suspend Profile Link</span>
                                    </>
                                  )}
                                </button>

                                {/* Edit fee / login details (Admin Direct Cards only) */}
                                {canImpersonate(u) && (
                                  <>
                                    <button
                                      type="button"
                                      onClick={() => {
                                        setOpenMenuId(null);
                                        setEditing({ card: u, mode: "fee" });
                                      }}
                                      disabled={toggling === u.id || deleting || impersonatingId === u.id}
                                      className="w-full px-3.5 py-2.5 flex items-center gap-2.5 text-[#343C22] hover:bg-zinc-50 transition-colors cursor-pointer font-semibold"
                                    >
                                      <IndianRupee className="w-4 h-4 flex-shrink-0" />
                                      <span>Edit Fee</span>
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => {
                                        setOpenMenuId(null);
                                        setEditing({ card: u, mode: "login" });
                                      }}
                                      disabled={toggling === u.id || deleting || impersonatingId === u.id}
                                      className="w-full px-3.5 py-2.5 flex items-center gap-2.5 text-[#343C22] hover:bg-zinc-50 transition-colors cursor-pointer font-semibold"
                                    >
                                      <KeyRound className="w-4 h-4 flex-shrink-0" />
                                      <span>Edit Email / Password</span>
                                    </button>
                                  </>
                                )}

                                {/* Convert to agent / franchise */}
                                {canImpersonate(u) && (
                                  <button
                                    type="button"
                                    onClick={() => {
                                      setOpenMenuId(null);
                                      setConverting({ id: u.id, name: u.name, email: u.email, username: u.username, mobile: u.mobile });
                                    }}
                                    disabled={toggling === u.id || deleting || impersonatingId === u.id}
                                    className="w-full px-3.5 py-2.5 flex items-center gap-2.5 text-[#343C22] hover:bg-zinc-50 transition-colors cursor-pointer font-semibold"
                                  >
                                    <Repeat2 className="w-4 h-4 flex-shrink-0" />
                                    <span>Convert to Agent / Franchise</span>
                                  </button>
                                )}

                                <div className="my-1 border-t border-border" />

                                {/* Delete User & Link */}
                                <button
                                  type="button"
                                  onClick={() => {
                                    setOpenMenuId(null);
                                    setDeleteError(null);
                                    setDeleteTarget({
                                      id: u.id,
                                      name: u.name,
                                      email: u.email,
                                      username: u.username,
                                    });
                                  }}
                                  disabled={toggling === u.id || deleting || impersonatingId === u.id}
                                  className="w-full px-3.5 py-2.5 flex items-center gap-2.5 text-red-600 hover:bg-red-50 transition-colors cursor-pointer font-semibold"
                                >
                                  <Trash2 className="w-4 h-4 text-red-500 flex-shrink-0" />
                                  <span>Delete Link & User</span>
                                </button>
                              </div>
                            )}
                          </div>
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        {/* Pagination */}
        {pagination && pagination.last_page > 1 && (
          <div className="flex items-center justify-between px-5 py-3.5 border-t border-border bg-muted/50">
            <p className="text-xs text-muted-foreground">
              Showing <span className="font-semibold text-[#52525B]">{users.length}</span> of <span className="font-semibold text-[#52525B]">{pagination.total}</span> profiles
            </p>
            <div className="flex items-center gap-1.5">
              <button
                onClick={() => setPage(p => Math.max(1, p - 1))}
                disabled={page === 1 || loading}
                className="px-3 py-1.5 rounded-xl text-xs font-semibold text-[#52525B] bg-card border border-border hover:bg-muted/50 disabled:opacity-40 transition-all flex items-center gap-1 cursor-pointer"
              >
                <ChevronLeft className="w-3 h-3" />
                <span>Prev</span>
              </button>
              <span className="px-3 py-1.5 text-xs text-[#52525B] font-semibold">
                Page {page} of {pagination.last_page}
              </span>
              <button
                onClick={() => setPage(p => Math.min(pagination.last_page, p + 1))}
                disabled={page === pagination.last_page || loading}
                className="px-3 py-1.5 rounded-xl text-xs font-semibold text-[#52525B] bg-card border border-border hover:bg-muted/50 disabled:opacity-40 transition-all flex items-center gap-1 cursor-pointer"
              >
                <span>Next</span>
                <ChevronRight className="w-3 h-3" />
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Delete User Modal */}
      <ChangeUsernameDialog
        open={renaming !== null}
        onClose={() => setRenaming(null)}
        currentUsername={renaming?.username ?? ""}
        profileId={renaming?.profile_id}
        who="this"
        save={(name) => usernameApi.changeForUser(renaming!.id, name)}
        onSaved={(name) => {
          const id = renaming?.id;
          setUsers((list) => list.map((x) => (x.id === id ? { ...x, username: name } : x)));
          setActionFeedback(`Admin Direct Card address changed to /${name}. The old address forwards to it.`);
        }}
      />
      <EditAdminDirectCardModal
        card={editing?.card ?? null}
        mode={editing?.mode ?? "fee"}
        onClose={() => setEditing(null)}
        onSaved={(message) => {
          setEditing(null);
          setActionFeedback(message);
          setTimeout(() => setActionFeedback(null), 6000);
          fetchUsers();
        }}
      />
      <ConvertCardModal
        card={converting}
        onClose={() => setConverting(null)}
        onConverted={({ type, partnerId, partnerName }) => {
          const id = converting?.id;
          setConverting(null);
          setUsers((list) => list.filter((x) => x.id !== id));
          setPagination((p) => (p ? { ...p, total: Math.max(0, p.total - 1) } : p));
          setActionFeedback(
            `Card converted. ${partnerName} is now ${type === "franchise" ? "a franchise" : "an agent"} and the card is managed from their panel (/admin/${type === "franchise" ? "franchises" : "agents"}/${partnerId}).`
          );
          setTimeout(() => setActionFeedback(null), 8000);
        }}
      />
      <DeleteUserModal
        user={deleteTarget}
        isOpen={Boolean(deleteTarget)}
        isDeleting={deleting}
        error={deleteError}
        onClose={() => {
          if (!deleting) setDeleteTarget(null);
        }}
        onConfirm={handleConfirmDelete}
      />
    </div>
  );
}
