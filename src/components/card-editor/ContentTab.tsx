"use client";

import * as React from "react";
import {
  AtSign,
  Check,
  ChevronDown,
  ChevronRight,
  ChevronUp,
  CreditCard,
  FileText,
  Images,
  LayoutList,
  Link2,
  MousePointerClick,
  Pencil,
  Phone,
  ShoppingBag,
  UserRound,
  type LucideIcon,
} from "lucide-react";
import { useCardEditor } from "@/lib/editor/store";
import { getManifest } from "@/templates/manifests";
import type { CardContent, SectionKey } from "@/lib/zod/content";
import { cn } from "@/lib/utils";
import { Switch } from "./fields";
import {
  ActionsForm,
  CatalogForm,
  ContactForm,
  DocumentsForm,
  GalleryForm,
  IdentityForm,
  LinksForm,
  PaymentsForm,
  SocialsForm,
  sectionSummary,
} from "./ContentSections";
import { BlocksSection } from "./BlocksSection";
import { LeaveAttemptContext, SectionDialog } from "./SectionDialog";

interface PanelDef {
  title: string;
  /** One line under the title saying what the section holds. */
  description: string;
  icon: LucideIcon;
  Form: React.ComponentType;
  /** Card sections this panel controls (order + show/hide). */
  layoutKeys?: SectionKey[];
}

export const PANELS: Record<string, PanelDef> = {
  identity: { title: "Business details", description: "Name, photo, bio and opening hours", icon: UserRound, Form: IdentityForm },
  contact: { title: "Contact buttons", description: "Call, WhatsApp, email, website and directions", icon: Phone, Form: ContactForm },
  socials: { title: "Social links", description: "Instagram, LinkedIn, YouTube and more", icon: AtSign, Form: SocialsForm },
  catalog: { title: "Services & products", description: "What you offer, with photos and prices", icon: ShoppingBag, Form: CatalogForm, layoutKeys: ["services", "products"] },
  payments: { title: "Payments", description: "UPI and bank transfer details", icon: CreditCard, Form: PaymentsForm, layoutKeys: ["payments"] },
  gallery: { title: "Photo gallery", description: "Photos of your work", icon: Images, Form: GalleryForm, layoutKeys: ["gallery"] },
  links: { title: "Links & booking", description: "Booking page, menu, portfolio", icon: Link2, Form: LinksForm, layoutKeys: ["links"] },
  documents: { title: "Documents", description: "Brochures, menus and price lists", icon: FileText, Form: DocumentsForm, layoutKeys: ["documents"] },
  actions: { title: "Buttons on your card", description: "Save contact, share, QR code and reviews", icon: MousePointerClick, Form: ActionsForm },
  blocks: { title: "More blocks", description: "Text, video, FAQ, contact form and more", icon: LayoutList, Form: BlocksSection },
};

const TOP = ["identity", "contact", "socials"];
const BOTTOM = ["actions", "blocks"];
const BODY = ["catalog", "payments", "gallery", "links", "documents"];

/** Frosted card used for the progress box and the section groups. */
const GLASS =
  "rounded-2xl border border-white/70 bg-white/60 shadow-[0_1px_2px_rgba(16,24,40,0.04),0_10px_30px_-12px_rgba(16,24,40,0.12)] backdrop-blur-xl";

/** Body panels in the owner's section order (position of each panel's first section). */
function bodyOrder(layout: CardContent["layout"]): string[] {
  const index = (key: string) => layout.findIndex((e) => e.key === PANELS[key].layoutKeys?.[0]);
  return [...BODY].sort((a, b) => index(a) - index(b));
}

/** Setup progress, shown at the top of the Content tab. */
function progress(content: CardContent) {
  const steps = [
    { done: Boolean(content.identity.name && content.identity.role), next: "Add what you do", section: "identity" },
    { done: Boolean(content.identity.avatar_url), next: "Add a profile photo", section: "identity" },
    { done: Boolean(content.contact.phone || content.contact.whatsapp), next: "Add your phone or WhatsApp", section: "contact" },
    { done: Boolean(content.contact.email || content.contact.website), next: "Add an email or website", section: "contact" },
    { done: content.socials.length > 0, next: "Add a social link", section: "socials" },
    {
      done: content.catalog.services.length + content.catalog.products.length + content.links.length > 0,
      next: "Add a service, product or link",
      section: "catalog",
    },
  ];
  const done = steps.filter((s) => s.done).length;
  return { done, total: steps.length, next: steps.find((s) => !s.done) };
}

export function ContentTab() {
  const content = useCardEditor((s) => s.content);
  const templateId = useCardEditor((s) => s.templateId);
  const openSection = useCardEditor((s) => s.openSection);
  const setOpenSection = useCardEditor((s) => s.setOpenSection);
  const setPart = useCardEditor((s) => s.setPart);
  const manifest = getManifest(templateId);
  const order = [...TOP, ...bodyOrder(content.layout), ...BOTTOM];
  const p = progress(content);
  const active = openSection ? PANELS[openSection] : undefined;
  const activeIndex = openSection ? order.indexOf(openSection) : -1;
  const close = React.useCallback(() => setOpenSection(null), [setOpenSection]);

  // A section with a problem can't be left until it is fixed: show its errors instead.
  const [leaveAttempt, setLeaveAttempt] = React.useState(0);
  React.useEffect(() => setLeaveAttempt(0), [openSection]);
  const sectionProblem = openSection === "socials" && content.socials.some((s) => !s.url.trim());
  const guard = (go: () => void) => () => (sectionProblem ? setLeaveAttempt((n) => n + 1) : go());
  const percent = Math.round((p.done / p.total) * 100);

  const setVisible = (keys: SectionKey[], visible: boolean) =>
    setPart("layout", content.layout.map((e) => (keys.includes(e.key) ? { ...e, visible } : e)));

  const move = (panel: string, delta: number) => {
    const body = bodyOrder(content.layout);
    const i = body.indexOf(panel);
    const j = i + delta;
    if (j < 0 || j >= body.length) return;
    [body[i], body[j]] = [body[j], body[i]];
    // Rebuild the layout in the new panel order, keeping each panel's sections together.
    const keys = body.flatMap((b) => PANELS[b].layoutKeys ?? []);
    const rest = content.layout.filter((e) => !keys.includes(e.key));
    const byKey = new Map(content.layout.map((e) => [e.key, e]));
    setPart("layout", [...keys.map((k) => byKey.get(k)!).filter(Boolean), ...rest]);
  };

  const renderRow = (key: string) => {
    const panel = PANELS[key];
    const summary = sectionSummary(key, content);
    const keys = panel.layoutKeys;
    const visible = keys ? keys.some((k) => content.layout.find((e) => e.key === k)?.visible) : true;
    const supported = !keys || keys.some((k) => manifest.sections.includes(k));
    const body = bodyOrder(content.layout);
    const bodyIndex = body.indexOf(key);
    const statusText = !supported ? `Not in ${manifest.name}` : !visible ? "Hidden" : key === "blocks" ? "Optional" : summary.filled ? summary.text : "Not added";
    const tone = !supported || !visible ? "muted" : summary.filled && key !== "blocks" ? "done" : "todo";
    const Icon = panel.icon;
    const editing = openSection === key;
    return (
      <li
        key={key}
        id={`panel-${key}`}
        className={cn(
          "group relative flex items-center gap-2 px-3 transition-colors duration-200 hover:bg-[#F5F3FF] sm:px-4",
          editing && "bg-[#EFECFD] hover:bg-[#EFECFD]"
        )}
      >
        {/* Accent bar: grows in on hover, stays while the section is open. */}
        <span
          aria-hidden="true"
          className={cn(
            "pointer-events-none absolute inset-y-2.5 left-0 w-[3px] origin-center rounded-r-full bg-[#5B3FE4] transition-transform duration-200 group-hover:scale-y-100",
            editing ? "scale-y-100" : "scale-y-0"
          )}
        />
        <button
          type="button"
          onClick={() => setOpenSection(key)}
          aria-haspopup="dialog"
          aria-label={`Edit ${panel.title}`}
          className="flex min-w-0 flex-1 items-center gap-3 py-3.5 text-left outline-none transition-transform duration-150 active:scale-[0.985] focus-visible:rounded-lg focus-visible:ring-2 focus-visible:ring-[#5B3FE4]/40"
        >
          <span
            className={cn(
              "relative flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border transition-all duration-200 group-hover:-translate-y-0.5 group-hover:shadow-md",
              tone === "done" ? "border-[#18181B] bg-[#18181B] text-white" : "border-white/80 bg-white/80 text-[#3F3F46] shadow-sm",
              !visible && "opacity-50"
            )}
          >
            <Icon className="h-5 w-5" aria-hidden="true" />
            {tone === "done" && (
              <span className="absolute -bottom-1 -right-1 flex h-[18px] w-[18px] items-center justify-center rounded-full border-2 border-white bg-success text-white">
                <Check className="h-2.5 w-2.5" strokeWidth={3.5} aria-hidden="true" />
              </span>
            )}
          </span>
          <span className={cn("min-w-0 flex-1", !visible && "opacity-60")}>
            <span className="flex min-w-0 items-center gap-2">
              <span className="truncate text-[15px] font-semibold text-foreground">{panel.title}</span>
              <span
                className={cn(
                  "inline-block max-w-[140px] shrink-0 truncate rounded-full px-2 py-0.5 text-[11px] font-semibold sm:max-w-[180px]",
                  tone === "done" && "bg-[#DCFCE7] text-[#166534]",
                  tone === "todo" && "bg-[#F4F4F5] text-[#71717A]",
                  tone === "muted" && "bg-[#F4F4F5] text-[#A1A1AA]"
                )}
              >
                {statusText}
              </span>
            </span>
          </span>
        </button>

        <span className="flex shrink-0 items-center gap-1 sm:gap-2">
          {bodyIndex >= 0 && (
            <span className="hidden items-center opacity-0 transition-opacity focus-within:opacity-100 group-hover:opacity-100 lg:flex">
              <button type="button" aria-label={`Move ${panel.title} up`} disabled={bodyIndex === 0} onClick={() => move(key, -1)} className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-muted-foreground hover:bg-white hover:text-foreground disabled:opacity-30">
                <ChevronUp className="h-4 w-4" aria-hidden="true" />
              </button>
              <button type="button" aria-label={`Move ${panel.title} down`} disabled={bodyIndex === body.length - 1} onClick={() => move(key, 1)} className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-muted-foreground hover:bg-white hover:text-foreground disabled:opacity-30">
                <ChevronDown className="h-4 w-4" aria-hidden="true" />
              </button>
            </span>
          )}
          {keys && <Switch checked={visible} onChange={(v) => setVisible(keys, v)} label={`Show ${panel.title} on card`} />}
          <button
            type="button"
            tabIndex={-1}
            aria-hidden="true"
            onClick={() => setOpenSection(key)}
            className={cn(
              "inline-flex h-8 items-center gap-1.5 rounded-lg px-2 text-[13px] font-semibold transition-all duration-200 sm:px-2.5",
              editing
                ? "bg-[#18181B] text-white"
                : "text-[#71717A] group-hover:bg-[#18181B] group-hover:text-white lg:pointer-events-none lg:w-0 lg:overflow-hidden lg:px-0 lg:opacity-0 lg:group-hover:pointer-events-auto lg:group-hover:w-auto lg:group-hover:px-2.5 lg:group-hover:opacity-100"
            )}
          >
            <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
            <span className="hidden sm:inline">{editing ? "Editing" : "Edit"}</span>
          </button>
        </span>
      </li>
    );
  };

  const groups = [
    { id: "basics", title: "Basics", keys: TOP },
    { id: "business", title: "Your business", keys: bodyOrder(content.layout) },
    { id: "extras", title: "Extras", keys: BOTTOM },
  ];

  return (
    <div className="space-y-6">
      <div className={cn(GLASS, "p-4 sm:p-5")}>
        <div className="flex items-center justify-between gap-3">
          <div>
            <div className="text-[15px] font-semibold text-foreground">
              {p.next ? `Your card is ${percent}% done` : "Your card is ready to share"}
            </div>
            <div className="text-[13px] text-muted-foreground">{p.done} of {p.total} steps complete</div>
          </div>
          {p.next && (
            <button
              type="button"
              onClick={() => setOpenSection(p.next!.section)}
              className="inline-flex h-9 shrink-0 items-center gap-1 rounded-lg bg-[#18181B] px-3.5 text-[13px] font-semibold text-white hover:bg-[#27272A]"
            >
              {p.next.next}
              <ChevronRight className="h-4 w-4" aria-hidden="true" />
            </button>
          )}
        </div>
        <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-[#18181B]/10" role="progressbar" aria-valuenow={percent} aria-valuemin={0} aria-valuemax={100} aria-label="Card setup">
          <div className="h-full rounded-full bg-primary transition-all" style={{ width: `${percent}%` }} />
        </div>
      </div>

      <div>
        <h2 className="text-lg font-semibold text-foreground">What&apos;s on your card</h2>
        <p className="text-[13px] text-muted-foreground">Tap a section to edit it. Use the switch to show or hide it.</p>
      </div>

      {groups.map((group) => (
        <section key={group.id} aria-labelledby={`group-${group.id}`} className="space-y-2">
          <h3 id={`group-${group.id}`} className="px-1 text-[11px] font-semibold uppercase tracking-[0.08em] text-muted-foreground">{group.title}</h3>
          <ul className={cn(GLASS, "divide-y divide-[#18181B]/[0.06] overflow-hidden")}>{group.keys.map(renderRow)}</ul>
        </section>
      ))}

      {active && (
        <SectionDialog
          title={active.title}
          description={active.description}
          icon={active.icon}
          headerAction={
            active.layoutKeys ? (
              <span className="flex items-center gap-2 self-center pr-1 text-[13px] font-medium text-muted-foreground">
                <span className="hidden sm:inline">Show on card</span>
                <Switch
                  checked={active.layoutKeys.some((k) => content.layout.find((e) => e.key === k)?.visible)}
                  onChange={(v) => setVisible(active.layoutKeys!, v)}
                  label={`Show ${active.title} on card`}
                />
              </span>
            ) : undefined
          }
          onClose={guard(close)}
          onPrev={activeIndex > 0 ? guard(() => setOpenSection(order[activeIndex - 1])) : undefined}
          onNext={activeIndex < order.length - 1 ? guard(() => setOpenSection(order[activeIndex + 1])) : undefined}
          prevLabel={activeIndex > 0 ? PANELS[order[activeIndex - 1]].title : undefined}
          nextLabel={activeIndex < order.length - 1 ? PANELS[order[activeIndex + 1]].title : undefined}
        >
          <LeaveAttemptContext.Provider value={leaveAttempt}>
            <active.Form />
          </LeaveAttemptContext.Provider>
        </SectionDialog>
      )}
    </div>
  );
}
