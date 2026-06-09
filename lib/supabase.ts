import { createBrowserClient } from "@supabase/ssr"
import { getSupabasePublicEnv } from "@/lib/env"

let client: ReturnType<typeof createBrowserClient> | null = null

export function getSupabaseBrowserClient() {
  if (!client) {
    const { url, anonKey } = getSupabasePublicEnv()
    client = createBrowserClient(url, anonKey)
  }
  return client
}

/** @deprecated Prefira getSupabaseBrowserClient() ou server actions */
export const supabase = new Proxy({} as ReturnType<typeof createBrowserClient>, {
  get(_target, prop) {
    return Reflect.get(getSupabaseBrowserClient(), prop)
  },
})
