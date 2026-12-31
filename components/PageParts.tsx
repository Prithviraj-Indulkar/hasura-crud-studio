import Link from "next/link";
import { ArrowLeft, type LucideIcon } from "lucide-react";

type HeaderProps = {
  title: string;
  description?: React.ReactNode;
  back?: { href: string; label: string };
  /** Buttons for what can be done on this page. */
  children?: React.ReactNode;
};

export const PageHeader = ({ title, description, back, children }: HeaderProps) => (
  <div className="space-y-3">
    {back && (
      <Link href={back.href} className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-primary">
        <ArrowLeft className="h-4 w-4" /> {back.label}
      </Link>
    )}
    <div className="flex flex-wrap items-start justify-between gap-4">
      <div className="min-w-0 space-y-1">
        <h1 className="text-2xl font-semibold tracking-tight">{title}</h1>
        {description && <p className="text-sm text-muted-foreground">{description}</p>}
      </div>
      {children && <div className="flex flex-wrap gap-2">{children}</div>}
    </div>
  </div>
);

type EmptyProps = { icon: LucideIcon; title: string; children?: React.ReactNode };

export const EmptyState = ({ icon: Icon, title, children }: EmptyProps) => (
  <div className="flex flex-col items-center px-6 py-12 text-center">
    <span className="mb-4 rounded-full bg-accent p-3 text-accent-foreground">
      <Icon className="h-6 w-6" />
    </span>
    <h2 className="font-medium">{title}</h2>
    {children && <div className="mt-1 max-w-md text-sm text-muted-foreground">{children}</div>}
  </div>
);

type PanelProps = { title: string; action?: React.ReactNode; children: React.ReactNode };

/** A titled box in a form. */
export const Panel = ({ title, action, children }: PanelProps) => (
  <section className="rounded-lg border bg-card p-5 shadow-xs">
    <div className="mb-4 flex min-h-8 items-center justify-between gap-2">
      <h2 className="font-semibold">{title}</h2>
      {action}
    </div>
    {children}
  </section>
);
