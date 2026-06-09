"use client"

import { useEffect, useRef, useState } from "react"
import Link from "next/link"
import { usePathname } from "next/navigation"
import { signOut } from "@/lib/actions/auth"
import { Button } from "@/components/ui/button"
import {
  ShoppingCart,
  Package,
  LayoutDashboard,
  LogOut,
  Menu,
  X,
  ChevronDown,
  Home,
  Boxes,
  Receipt,
} from "lucide-react"

interface AppLayoutProps {
  children: React.ReactNode
  email: string
}

const navigation = [
  { name: "Dashboard", href: "/dashboard", icon: LayoutDashboard },
  { name: "Nova compra", href: "/compras/nova", icon: ShoppingCart },
  { name: "Compras", href: "/compras", icon: Receipt },
  { name: "Despensa", href: "/despensa", icon: Package },
  { name: "Produtos", href: "/produtos", icon: Boxes },
]

export default function AppLayout({ children, email }: AppLayoutProps) {
  const pathname = usePathname()
  const [sidebarOpen, setSidebarOpen] = useState(false)
  const [userMenuOpen, setUserMenuOpen] = useState(false)
  const userMenuRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (userMenuRef.current && !userMenuRef.current.contains(event.target as Node)) {
        setUserMenuOpen(false)
      }
    }
    document.addEventListener("mousedown", handleClickOutside)
    return () => document.removeEventListener("mousedown", handleClickOutside)
  }, [])

  const handleLogout = async () => {
    await signOut()
  }

  const pageTitle =
    navigation.find((n) => pathname === n.href || pathname.startsWith(n.href + "/"))?.name ??
    "Despensa"

  return (
    <div className="min-h-screen bg-background flex">
      {sidebarOpen && (
        <div
          className="fixed inset-0 bg-gray-600/75 z-40 lg:hidden"
          onClick={() => setSidebarOpen(false)}
        />
      )}

      <aside
        className={`
          fixed lg:sticky top-0 left-0 z-50 w-64 min-w-[16rem] h-screen flex-shrink-0
          bg-card shadow-lg transform transition-transform duration-300 ease-in-out
          ${sidebarOpen ? "translate-x-0" : "-translate-x-full lg:translate-x-0"}
        `}
      >
        <div className="flex flex-col h-full">
          <div className="flex items-center justify-between h-16 px-6 border-b">
            <Link href="/dashboard" className="flex items-center gap-2">
              <Home className="h-8 w-8 text-primary" />
              <span className="text-xl font-bold text-foreground">Despensa</span>
            </Link>
            <button className="lg:hidden" onClick={() => setSidebarOpen(false)} aria-label="Fechar menu">
              <X className="h-6 w-6 text-muted-foreground" />
            </button>
          </div>

          <nav className="flex-1 px-4 py-6 space-y-1 overflow-y-auto">
            {navigation.map((item) => {
              const Icon = item.icon
              const current =
                item.href === "/compras"
                  ? pathname === "/compras"
                  : pathname === item.href || pathname.startsWith(`${item.href}/`)
              return (
                <Link
                  key={item.name}
                  href={item.href}
                  onClick={() => setSidebarOpen(false)}
                  className={`
                    flex items-center px-4 py-3 text-sm font-medium rounded-lg transition-colors
                    ${current ? "bg-accent text-primary" : "text-foreground hover:bg-muted"}
                  `}
                >
                  <Icon className="h-5 w-5 mr-2 shrink-0" />
                  {item.name}
                </Link>
              )
            })}
          </nav>

          <div className="border-t p-4">
            <div className="flex items-center">
              <div className="h-10 w-10 rounded-full bg-primary flex items-center justify-center text-primary-foreground font-medium">
                {email[0]?.toUpperCase() ?? "?"}
              </div>
              <div className="ml-3 flex-1 min-w-0">
                <p className="text-sm font-medium truncate">Minha casa</p>
                <p className="text-xs text-muted-foreground truncate">{email}</p>
              </div>
            </div>
          </div>
        </div>
      </aside>

      <div className="flex-1 min-w-0 flex flex-col">
        <div className="sticky top-0 z-30 bg-card border-b h-16 flex items-center px-4 lg:px-8 gap-4">
          <button className="lg:hidden" onClick={() => setSidebarOpen(true)} aria-label="Abrir menu">
            <Menu className="h-6 w-6 text-muted-foreground" />
          </button>
          <h1 className="text-xl font-semibold text-foreground flex-1">{pageTitle}</h1>

          <div className="relative" ref={userMenuRef}>
            <button
              onClick={() => setUserMenuOpen(!userMenuOpen)}
              className="flex items-center gap-2 p-2 rounded-lg hover:bg-muted transition-colors"
            >
              <div className="h-9 w-9 rounded-full bg-primary flex items-center justify-center text-primary-foreground font-medium">
                {email[0]?.toUpperCase() ?? "?"}
              </div>
              <ChevronDown
                className={`h-4 w-4 text-muted-foreground transition-transform ${userMenuOpen ? "rotate-180" : ""}`}
              />
            </button>
            {userMenuOpen && (
              <div className="absolute right-0 mt-2 w-56 bg-card rounded-lg shadow-lg border py-1 z-50">
                <div className="px-4 py-3 border-b">
                  <p className="text-xs text-muted-foreground truncate">{email}</p>
                </div>
                <button
                  onClick={handleLogout}
                  className="w-full flex items-center gap-2 px-4 py-2 text-sm text-destructive hover:bg-red-50"
                >
                  <LogOut className="h-4 w-4" />
                  Sair
                </button>
              </div>
            )}
          </div>
        </div>

        <main className="p-4 lg:p-8">{children}</main>
      </div>
    </div>
  )
}
