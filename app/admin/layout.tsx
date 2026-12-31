"use client";

import { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Database, Image as ImageIcon, Layers, Menu, Table2, X } from "lucide-react";
import { ConfirmProvider } from "@/components/Confirm";
import { SchemasProvider, useSchemas } from "@/components/Schemas";
import { humanize } from "@/lib/schema";
import { cn } from "@/lib/utils";

export default function AdminLayout({ children }: { children: React.ReactNode }) {
  return (
    <SchemasProvider>
      <ConfirmProvider>
        <div className="min-h-screen lg:pl-60">
          <Sidebar />
          <main className="mx-auto max-w-6xl space-y-6 px-4 py-6 sm:px-6 lg:px-8 lg:py-8">{children}</main>
        </div>
      </ConfirmProvider>
    </SchemasProvider>
  );
}

/** The menu: at the side on large screens, behind a button at the top on small ones. */
function Sidebar() {
  const [open, setOpen] = useState(false);
  const { schemas } = useSchemas();
  const close = () => setOpen(false);

  return (
    <header className="bg-sidebar text-sidebar-foreground lg:fixed lg:inset-y-0 lg:left-0 lg:flex lg:w-60 lg:flex-col">
      <div className="flex items-center justify-between px-4 py-3 lg:py-5">
        <Link href="/admin/schemas" onClick={close} className="flex items-center gap-2.5 font-semibold">
          <span className="rounded-md bg-primary p-1.5 text-primary-foreground">
            <Layers className="h-4 w-4" />
          </span>
          Hasura CRUD Studio
        </Link>
        <button
          type="button"
          aria-expanded={open}
          aria-controls="menu"
          aria-label={open ? "Close menu" : "Open menu"}
          onClick={() => setOpen(!open)}
          className="rounded-md p-2 hover:bg-sidebar-accent lg:hidden"
        >
          {open ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
        </button>
      </div>
      <nav
        id="menu"
        aria-label="Main"
        className={cn("space-y-6 px-3 pb-4 lg:block lg:min-h-0 lg:flex-1 lg:overflow-y-auto", !open && "hidden")}
      >
        <ul className="space-y-1">
          <MenuLink href="/admin/schemas" icon={Database} label="Schemas" onClick={close} />
          <MenuLink href="/admin/media" icon={ImageIcon} label="Media library" onClick={close} />
        </ul>
        {!!schemas?.length && (
          <div>
            <h2 className="mb-2 px-3 text-xs font-medium text-sidebar-muted">Records</h2>
            <ul className="space-y-1">
              {schemas.map(({ name }) => (
                <MenuLink key={name} href={`/admin/data/${name}`} icon={Table2} label={humanize(name)} onClick={close} />
              ))}
            </ul>
          </div>
        )}
      </nav>
    </header>
  );
}

type MenuLinkProps = { href: string; icon: typeof Database; label: string; onClick: () => void };

function MenuLink({ href, icon: Icon, label, onClick }: MenuLinkProps) {
  const pathname = usePathname();
  const active = pathname === href || pathname.startsWith(`${href}/`);
  return (
    <li>
      <Link
        href={href}
        onClick={onClick}
        aria-current={active ? "page" : undefined}
        className={cn(
          "flex items-center gap-3 rounded-md px-3 py-2 text-sm transition-colors",
          active
            ? "bg-sidebar-accent font-medium"
            : "text-sidebar-muted hover:bg-sidebar-accent/50 hover:text-sidebar-foreground"
        )}
      >
        <Icon className="h-4 w-4 shrink-0" />
        <span className="truncate">{label}</span>
      </Link>
    </li>
  );
}
