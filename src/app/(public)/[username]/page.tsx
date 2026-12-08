import { cache } from "react";
import { headers } from "next/headers";
import { notFound, permanentRedirect } from "next/navigation";
import { UsernameSchema } from "@/lib/validation/profile";
import { ProfileRenderer } from "@/components/profile/ProfileRenderer";
import { ProfileJsonLd } from "@/components/profile/ProfileJsonLd";
import { resolveProfileMetadata } from "@/lib/seo/metadata-resolver";
import type { PublicProfile, ThemeTokens } from "@/types/profile";
import type { Metadata } from "next";

interface PublicProfilePageProps {
  params: Promise<{ username: string }>;
}

const LARAVEL_INTERNAL_URL =
  process.env.LARAVEL_INTERNAL_API_URL ||
  process.env.NEXT_PUBLIC_API_URL ||
  "http://127.0.0.1:8000";

export const revalidate = 60;

/** On by default in production; set AGENT_DOMAIN_REDIRECTS=0 to keep agent cards on the main domain too. */
function agentRedirectsEnabled(): boolean {
  const flag = process.env.AGENT_DOMAIN_REDIRECTS;
  if (flag === "0" || flag === "false") return false;
  if (flag === "1" || flag === "true") return true;
  return process.env.NODE_ENV === "production";
}

interface PublicProfileResponse extends PublicProfile {
  theme_tokens?: ThemeTokens | null;
}

const getPublicProfile = cache(async (username: string): Promise<PublicProfileResponse | null> => {
  const normalized = username.trim().toLowerCase();
  const url = `${LARAVEL_INTERNAL_URL}/api/v1/p/${encodeURIComponent(normalized)}`;

  try {
    const res = await fetch(url, {
      headers: {
        Accept: "application/json",
      },
      next: {
        revalidate: 60,
        tags: [`profile-${normalized}`],
      },
    });

    if (!res.ok) {
      return null;
    }

    const payload = await res.json();
    if (payload && payload.success && payload.data) {
      return payload.data as PublicProfileResponse;
    }

    return null;
  } catch {
    return null;
  }
});

/**
 * The card's new username when `username` is an old address of a card that was renamed (the API
 * answers 404 with code USERNAME_MOVED). Only asked after a card wasn't found.
 */
const getMovedUsername = cache(async (username: string): Promise<string | null> => {
  const normalized = username.trim().toLowerCase();
  try {
    const res = await fetch(`${LARAVEL_INTERNAL_URL}/api/v1/p/${encodeURIComponent(normalized)}`, {
      headers: { Accept: "application/json" },
      next: { revalidate: 60, tags: [`profile-${normalized}`] },
    });
    if (res.status !== 404) return null;
    const payload = await res.json().catch(() => null);
    const moved = payload?.error?.code === "USERNAME_MOVED" ? payload?.error?.details?.username : null;
    return typeof moved === "string" && UsernameSchema.safeParse(moved).success ? moved : null;
  } catch {
    return null;
  }
});

/**
 * Is this card served on the current host? Agent domains (header set by middleware) only serve
 * that agent's customers' cards — page and metadata alike, so nothing about other cards leaks.
 */
async function servedHere(profile: PublicProfileResponse): Promise<boolean> {
  const agentHost = (await headers()).get("x-agent-domain");
  return !agentHost || profile.agent_domain === agentHost;
}

const NOT_FOUND_METADATA: Metadata = {
  title: "Card not found",
  robots: { index: false, follow: false },
};

export async function generateMetadata({
  params,
}: PublicProfilePageProps): Promise<Metadata> {
  const { username } = await params;
  const profile = await getPublicProfile(username);

  if (!profile || !(await servedHere(profile))) return NOT_FOUND_METADATA;

  const meta = resolveProfileMetadata(profile);

  return {
    // meta.title already ends with the brand; skip the layout's "| Tapwo" suffix.
    title: { absolute: meta.title },
    description: meta.description,
    keywords: meta.keywords.length > 0 ? meta.keywords : undefined,
    alternates: {
      canonical: meta.canonicalUrl,
    },
    robots: {
      index: meta.isIndexable,
      follow: meta.isIndexable,
      googleBot: {
        index: meta.isIndexable,
        follow: meta.isIndexable,
        "max-image-preview": "large",
        "max-snippet": -1,
      },
    },
    openGraph: {
      type: "profile",
      title: meta.ogTitle,
      description: meta.ogDescription,
      url: meta.canonicalUrl,
      siteName: profile.agent_domain ? (profile.agent_brand?.name ?? undefined) : "Tapwo",
      username: profile.username,
      images: [
        {
          url: meta.ogImage,
          width: 1200,
          height: 630,
          alt: meta.ogTitle,
        },
      ],
    },
    twitter: {
      card: "summary_large_image",
      title: meta.ogTitle,
      description: meta.ogDescription,
      images: [meta.ogImage],
    },
  };
}

export default async function PublicProfilePage({ params }: PublicProfilePageProps) {
  const { username } = await params;

  // Validate username format
  const parsedUsername = UsernameSchema.safeParse(username.toLowerCase());
  if (!parsedUsername.success) {
    notFound();
  }

  const profile = await getPublicProfile(username);
  if (!profile) {
    // Renamed card: old links, QR codes and NFC cards forward to the new address.
    const moved = await getMovedUsername(username);
    if (moved) permanentRedirect(`/${moved}`);
    notFound();
  }

  // Agent domains (set by middleware) only serve that agent's customers' cards.
  if (!(await servedHere(profile))) notFound();
  const onAgentHost = Boolean((await headers()).get("x-agent-domain"));
  if (!onAgentHost && profile.agent_domain && agentRedirectsEnabled()) {
    // A card made by an agent with a live domain is always shown on that domain.
    permanentRedirect(`https://${profile.agent_domain}/${profile.username}`);
  }

  const blocks = profile.blocks ?? [];

  return (
    <>
      <ProfileJsonLd profile={profile} />
      <ProfileRenderer
        profile={profile}
        blocks={blocks}
        templateId={profile.template_id}
        themeTokens={profile.theme_tokens}
      />
    </>
  );
}
