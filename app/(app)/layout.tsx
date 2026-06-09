import { createClient } from "@/lib/supabase-server"
import AppLayout from "@/components/layout/AppLayout"
import { redirect } from "next/navigation"

export default async function AppShellLayout({
  children,
}: {
  children: React.ReactNode
}) {
  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()

  if (!user) redirect("/entrar")

  return <AppLayout email={user.email ?? ""}>{children}</AppLayout>
}
