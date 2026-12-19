import type { SupabaseClient } from "@supabase/supabase-js";

export type SocialProvider = "google" | "kakao" | "custom:naver";

export const socialProviders: Array<{
  id: SocialProvider;
  name: string;
  mark: string;
}> = [
  { id: "google", name: "Google", mark: "G" },
  { id: "custom:naver", name: "네이버", mark: "N" },
  { id: "kakao", name: "카카오톡", mark: "K" },
];

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL?.trim() ?? "";
const supabaseKey =
  import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY?.trim() ??
  import.meta.env.VITE_SUPABASE_ANON_KEY?.trim() ??
  "";
const enabledProviders = new Set(
  (import.meta.env.VITE_SOCIAL_AUTH_PROVIDERS ?? "")
    .split(",")
    .map((provider: string) => provider.trim())
    .filter(Boolean),
);

export const socialAuthConfigured = Boolean(supabaseUrl && supabaseKey);

export function isSocialProviderEnabled(provider: SocialProvider) {
  return socialAuthConfigured && enabledProviders.has(provider);
}

let clientPromise: Promise<SupabaseClient> | undefined;

export function getSocialAuthClient() {
  if (!socialAuthConfigured) return Promise.resolve(null);
  clientPromise ??= import("@supabase/supabase-js").then(({ createClient }) =>
    createClient(supabaseUrl, supabaseKey, {
      auth: {
        flowType: "pkce",
        persistSession: true,
        autoRefreshToken: true,
        detectSessionInUrl: true,
      },
    }),
  );
  return clientPromise;
}
