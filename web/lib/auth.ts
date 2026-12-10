import { createServerClient, type SetAllCookies } from "@supabase/ssr";
import { createClient, type User } from "@supabase/supabase-js";
import { cookies } from "next/headers";
import type { Database } from "../../supabase/database.types";

const authSettings = () => ({
  url: process.env.SUPABASE_URL!,
  key: process.env.SUPABASE_PUBLISHABLE_KEY!,
});
const noCacheFetch: typeof fetch = (input, init) => fetch(input, { ...init, cache: "no-store" });

export function webClient(
  getAll: () => { name: string; value: string }[],
  setAll: SetAllCookies,
) {
  const { url, key } = authSettings();
  return createServerClient<Database>(url, key, {
    cookieOptions: { httpOnly: true, sameSite: "lax", secure: process.env.DORSE_SECURE_COOKIES === "1" },
    cookies: { getAll, setAll },
    global: { fetch: noCacheFetch },
  });
}

export async function browserSession(mutable = false) {
  const jar = await cookies();
  return webClient(() => jar.getAll(), (changes) => {
    if (mutable) for (const { name, value, options } of changes) jar.set(name, value, options);
  });
}

export async function requestSession(request: Request) {
  const authorization = request.headers.get("authorization");
  if (authorization === null) {
    const client = await browserSession(true);
    const { data } = await client.auth.getUser();
    return { client, user: data.user };
  }
  const token = /^Bearer ([^\s]+)$/i.exec(authorization)?.[1];
  if (!token) return null;
  const { url, key } = authSettings();
  const auth = createClient(url, key, {
    auth: { persistSession: false, autoRefreshToken: false },
    global: { fetch: noCacheFetch },
  });
  const { data: { user } } = await auth.auth.getUser(token);
  if (!user) return null;
  const client = createClient<Database>(url, key, { accessToken: async () => token, global: { fetch: noCacheFetch } });
  return { client, user };
}

export async function membership(client: Awaited<ReturnType<typeof browserSession>>, user: User) {
  const { data, error } = await client.from("uye").select("*").eq("user_id", user.id).maybeSingle();
  if (error) throw error;
  return data;
}
