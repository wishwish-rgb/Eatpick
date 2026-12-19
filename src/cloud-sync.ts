import { getSocialAuthClient } from "./auth";

export type CloudAppData = Record<string, unknown>;

export async function readUserAppData(userId: string) {
  const client = await getSocialAuthClient();
  if (!client) throw new Error("Supabase 연결 설정이 없어요.");

  const { data: authData, error: authError } = await client.auth.getUser();
  if (authError) throw authError;
  if (authData.user?.id !== userId) throw new Error("로그인 계정을 확인해 주세요.");

  const { data, error } = await client
    .from("user_app_data")
    .select("payload")
    .eq("user_id", userId)
    .maybeSingle();
  if (error) throw error;

  const payload = data?.payload;
  if (!payload || typeof payload !== "object" || Array.isArray(payload)) return null;
  return payload as CloudAppData;
}

export async function writeUserAppData(userId: string, payload: CloudAppData) {
  const client = await getSocialAuthClient();
  if (!client) throw new Error("Supabase 연결 설정이 없어요.");

  const { data: authData, error: authError } = await client.auth.getUser();
  if (authError) throw authError;
  if (authData.user?.id !== userId) throw new Error("로그인 계정을 확인해 주세요.");

  const { error } = await client.from("user_app_data").upsert(
    {
      user_id: userId,
      payload,
      updated_at: new Date().toISOString(),
    },
    { onConflict: "user_id" },
  );
  if (error) throw error;
}
