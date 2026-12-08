import { NextRequest, NextResponse } from "next/server";
import { redirectToPath } from "@/lib/utils/redirect";

/**
 * Template Preview API Route
 * Legacy endpoint deprecated in favor of static assets in /public.
 */
export async function GET(
  _request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;

  if (id === "vcard") {
    return redirectToPath("/vcard-preview.png");
  }

  if (id === "botanical") {
    return redirectToPath("/botanical-preview.png");
  }

  return new NextResponse("Preview not found", { status: 404 });
}
