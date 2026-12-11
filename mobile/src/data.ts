import "react-native-url-polyfill/auto";
import { createClient } from "@supabase/supabase-js";
import * as SecureStore from "expo-secure-store";
import type { Database } from "../../supabase/database.types";
import type { ApiIssue, Command, Member, MobileRole, Order } from "./domain";

const url = process.env.EXPO_PUBLIC_SUPABASE_URL;
const key = process.env.EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
const api = process.env.EXPO_PUBLIC_DORSE_API_URL;
const storageKey = "dorse-" + url?.replace(/[^\w.-]/g, "-") + "-auth";

export const supabase = url && key && api ? createClient<Database>(url, key, {
  auth: {
    storage: { getItem: SecureStore.getItemAsync, setItem: SecureStore.setItemAsync, removeItem: SecureStore.deleteItemAsync },
    storageKey,
    autoRefreshToken: true,
    persistSession: true,
    detectSessionInUrl: false,
  },
}) : null;

export type Connection = { member: Member; generation: number; expiresAt: string };
export class DataError extends Error implements ApiIssue {
  readonly status: number;
  readonly code?: string;

  constructor(status: number, code?: string) {
    super(code ?? String(status));
    this.status = status;
    this.code = code;
  }
}

function client() {
  if (!supabase) throw new DataError(503);
  return supabase;
}

function authError(error: { status?: number; code?: string }) {
  const invalidSession = error.code === "refresh_token_not_found" || error.code === "refresh_token_already_used"
    || error.code === "session_not_found" || error.code === "bad_jwt";
  return new DataError(invalidSession ? 401 : error.status ?? 0, error.code);
}

function queryError(error: { code: string }, status: number) {
  return new DataError(status >= 400 ? status : 0, error.code);
}

export async function abandonSession() {
  const { error } = await client().auth.signOut({ scope: "local" });
  if (error) throw authError(error);
}

export async function currentConnection(): Promise<Connection | null> {
  const instance = client();
  const { data: { session }, error: sessionError } = await instance.auth.getSession();
  if (sessionError) throw authError(sessionError);
  if (!session) return null;

  // User ID only scopes the query. RLS always verifies the JWT and membership on the server.
  const membership = await instance.from("uye")
    .select("id, atolye_id, ad, rol, uzmanlik, aktif")
    .eq("user_id", session.user.id).maybeSingle();
  if (membership.error) throw queryError(membership.error, membership.status);
  const member = membership.data;
  if (!member || member.rol === "patron" || !member.aktif) return null;
  const workshop = await instance.from("atolye").select("demo_nesli, demo_bitis")
    .eq("id", member.atolye_id).maybeSingle();
  if (workshop.error) throw queryError(workshop.error, workshop.status);
  if (!workshop.data?.demo_bitis) return null;
  return { member, generation: workshop.data.demo_nesli, expiresAt: workshop.data.demo_bitis };
}

async function post(path: string, body: object, token: string) {
  let response: Response;
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 10000);
  try {
    response = await fetch(api + "/api/" + path, {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: "Bearer " + token },
      body: JSON.stringify(body),
      signal: controller.signal,
    });
  } catch {
    throw new DataError(0);
  } finally {
    clearTimeout(timeout);
  }
  if (!response.ok) {
    const payload = await response.json().catch(() => null);
    throw new DataError(response.status, payload?.hata);
  }
}

async function anonymousToken() {
  const { data, error } = await client().auth.signInAnonymously();
  if (error) throw authError(error);
  if (!data.session) throw new DataError(401);
  return data.session.access_token;
}

export async function pair(body: { kod: string; rol: string; uzmanlik: string | null }) {
  const instance = client();
  // Recover a previously accepted pairing before trying to spend the code again.
  const existing = await currentConnection();
  if (existing && Date.parse(existing.expiresAt) > Date.now()) return existing;
  const { data: { session }, error } = await instance.auth.getSession();
  if (error) throw authError(error);
  let token = session?.access_token ?? await anonymousToken();
  try {
    await post("eslestirme", body, token);
  } catch (cause) {
    if (!(cause instanceof DataError) || !(cause.status === 0 || cause.status === 409 || cause.status >= 500)) throw cause;
    const recovered = await currentConnection();
    if (recovered && Date.parse(recovered.expiresAt) > Date.now()) return recovered;
    if (cause.code !== "uye_zaten_var") throw cause;

    // A previously paired account can remain in storage after its demo expires.
    // The failed insert rolls back code consumption, so retry with a new anonymous account.
    await abandonSession();
    token = await anonymousToken();
    await post("eslestirme", body, token);
  }
  const connection = await currentConnection();
  if (!connection) throw new DataError(401);
  return connection;
}

export async function loadOrders(atolyeId: string): Promise<Order[]> {
  const orders: Order[] = [];
  const size = 500;
  for (let start = 0; ; start += size) {
    const result = await client().from("siparis").select(
      "id,no,tip,dingil,boy,durum,istasyon,bekleyen_uzmanlik,musteri_asama,montaj_isi_var,teslim_tarihi,acilis_tarihi,surum,is_kaydi(id,istasyon,uye_id,baslangic,bitis)",
    ).eq("atolye_id", atolyeId).order("no").range(start, start + size - 1);
    if (result.error) throw queryError(result.error, result.status);
    orders.push(...result.data);
    if (result.data.length < size) return orders;
  }
}

async function accessToken() {
  const { data: { session }, error } = await client().auth.getSession();
  if (error) throw authError(error);
  if (!session) throw new DataError(401);
  return session.access_token;
}

export async function sendCommand(command: Command) {
  await post("komut", command, await accessToken());
}

export async function switchRole(role: MobileRole, generation: number) {
  await post("rol", { rol: role.rol, uzmanlik: role.uzmanlik, demo_nesli: generation }, await accessToken());
}
