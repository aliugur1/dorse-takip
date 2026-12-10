import { NextResponse, type NextRequest } from "next/server";
import { webClient } from "./lib/auth";

export async function proxy(request: NextRequest) {
  let response = NextResponse.next({ request });
  const client = webClient(() => request.cookies.getAll(), (changes) => {
    for (const { name, value } of changes) request.cookies.set(name, value);
    response = NextResponse.next({ request });
    for (const { name, value, options } of changes) response.cookies.set(name, value, options);
  });
  await client.auth.getClaims();
  response.headers.set("Cache-Control", "private, no-store");
  return response;
}

export const config = { matcher: ["/", "/pano", "/siparisler/:path*"] };
