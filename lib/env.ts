export function getSupabasePublicEnv() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim()
  const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY?.trim()

  if (!url || !anonKey) {
    throw new Error(
      "Supabase não configurado. Verifique NEXT_PUBLIC_SUPABASE_URL e NEXT_PUBLIC_SUPABASE_ANON_KEY no .env.local e reinicie o servidor (npm run dev)."
    )
  }

  if (!url.startsWith("https://") || !url.includes(".supabase.co")) {
    throw new Error("NEXT_PUBLIC_SUPABASE_URL parece inválida.")
  }

  return { url, anonKey }
}
