import { NextResponse } from "next/server";

/**
 * Redirect to a same-site path with a relative Location header (e.g. "/admin/my-links").
 *
 * Behind a proxy (Hostinger runs Next.js on 0.0.0.0:3000), request.url and request.nextUrl.origin
 * are the server's internal address, so `new URL(path, request.url)` sent browsers to
 * https://0.0.0.0:3000/... A relative Location is resolved by the browser against the address it
 * actually used, so it works on any host. Only paths starting with a single "/" are accepted.
 */
export function redirectToPath(path: string, status: 301 | 302 | 303 | 307 | 308 = 307): NextResponse {
  const safe = /^\/(?![/\\])/.test(path) ? path : "/";
  return new NextResponse(null, { status, headers: { Location: safe } });
}
