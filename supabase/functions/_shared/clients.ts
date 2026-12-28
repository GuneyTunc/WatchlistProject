import { createClient, type SupabaseClient } from 'jsr:@supabase/supabase-js@2';
import { HttpError } from './http.ts';

const url = Deno.env.get('SUPABASE_URL')!;
const serviceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
const anonKey = Deno.env.get('SUPABASE_ANON_KEY')!;

/** Bypasses RLS: only for writing the shared TMDB catalog cache and admin tasks. */
export const admin: SupabaseClient = createClient(url, serviceKey, {
  auth: { persistSession: false, autoRefreshToken: false },
});

/** Client acting as the caller (RLS applies). Throws 401 when the request is not signed in. */
export async function userClient(req: Request): Promise<{ client: SupabaseClient; userId: string }> {
  const authHeader = req.headers.get('Authorization');
  if (!authHeader) throw new HttpError(401, 'unauthorized');
  const client = createClient(url, anonKey, {
    global: { headers: { Authorization: authHeader } },
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const { data, error } = await client.auth.getUser(authHeader.replace(/^Bearer\s+/i, ''));
  if (error || !data.user) throw new HttpError(401, 'unauthorized');
  return { client, userId: data.user.id };
}
