"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Database, Image as ImageIcon } from "lucide-react";
import { cn } from "@/lib/utils";

const LINKS = [
  { label: "Schemas", href: "/admin/schemas", icon: Database, matches: ["/admin/schemas", "/admin/data"] },
  { label: "Media library", href: "/admin/media", icon: ImageIcon, matches: ["/admin/media"] },
];

export default function AdminLayout({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  return (
    <div className="min-h-screen bg-muted">
      <header className="border-b bg-background">
        <nav className="mx-auto flex max-w-6xl flex-wrap items-center gap-x-6 gap-y-2 px-4 py-3">
          <Link href="/admin/schemas" className="font-semibold">
            Hasura CRUD Studio
          </Link>
          {LINKS.map(({ label, href, icon: Icon, matches }) => (
            <Link
              key={href}
              href={href}
              className={cn(
                "flex items-center gap-2 rounded-md px-3 py-1.5 text-sm",
                matches.some((m) => pathname.startsWith(m))
                  ? "bg-muted font-medium"
                  : "text-muted-foreground hover:text-foreground"
              )}
            >
              <Icon className="h-4 w-4" />
              {label}
            </Link>
          ))}
        </nav>
      </header>
      <main className="mx-auto max-w-6xl space-y-6 px-4 py-8">{children}</main>
    </div>
  );
}
