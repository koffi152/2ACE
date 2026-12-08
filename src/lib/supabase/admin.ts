import { createClient as createSupabaseClient } from "@supabase/supabase-js";

/**
 * Client Supabase serveur avec clé secrète (service_role / sb_secret_...).
 * NE JAMAIS importer ce fichier dans un composant client ("use client").
 */
export function createAdminClient() {
  if (typeof window !== "undefined") {
    throw new Error(
      "Sécurité : le client administrateur Supabase ne peut pas être utilisé dans le navigateur.",
    );
  }

  const url = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim();
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY?.trim();

  if (!url || !serviceKey) {
    throw new Error(
      "Configuration serveur incomplète : NEXT_PUBLIC_SUPABASE_URL et SUPABASE_SERVICE_ROLE_KEY sont requis dans .env.local.",
    );
  }

  return createSupabaseClient(url, serviceKey, {
    auth: {
      autoRefreshToken: false,
      persistSession: false,
    },
  });
}
