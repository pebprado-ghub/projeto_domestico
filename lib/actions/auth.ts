"use server"

import { createClient } from "@/lib/supabase-server"
import { getSupabasePublicEnv } from "@/lib/env"
import { redirect } from "next/navigation"

export type SignInResult =
  | { ok: true }
  | { ok: false; error: string }

export async function signInWithPassword(
  email: string,
  password: string
): Promise<SignInResult> {
  try {
    getSupabasePublicEnv()
  } catch (e) {
    return {
      ok: false,
      error: e instanceof Error ? e.message : "Configuração do Supabase inválida",
    }
  }

  const supabase = await createClient()
  const { error } = await supabase.auth.signInWithPassword({
    email: email.trim(),
    password,
  })

  if (error) {
    const msg =
      error.message === "Failed to fetch"
        ? "Não foi possível conectar ao Supabase. Verifique internet, firewall ou se o projeto está ativo no dashboard."
        : error.message
    return { ok: false, error: msg }
  }

  return { ok: true }
}

export async function signOut() {
  const supabase = await createClient()
  await supabase.auth.signOut()
  redirect("/entrar")
}
