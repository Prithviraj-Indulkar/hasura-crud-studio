"use client";

import { useState } from "react";
import Link from "next/link";
import { Database, Pencil, Plus, Table2, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { useConfirm } from "@/components/Confirm";
import { EmptyState, PageHeader } from "@/components/PageParts";
import { ErrorMessage, Loading } from "@/components/PageState";
import { useSchemas } from "@/components/Schemas";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { api, showError } from "@/lib/client";
import { humanize } from "@/lib/schema";
import type { Schema } from "@/lib/types";

export default function SchemasPage() {
  const { schemas, error, reload } = useSchemas();
  const confirm = useConfirm();
  const [loadingExample, setLoadingExample] = useState(false);

  const loadExample = async () => {
    setLoadingExample(true);
    try {
      await api("/api/schemas/example", "POST");
      toast.success("Example loaded");
      await reload();
    } catch (e) {
      showError(e);
    } finally {
      setLoadingExample(false);
    }
  };

  const hide = async (schema: Schema) => {
    const sure = await confirm({
      title: `Remove "${humanize(schema.name)}" from the list?`,
      description: "Its table and records stay in the database.",
      action: "Remove",
    });
    if (!sure) return;
    try {
      await api(`/api/schemas?name=${encodeURIComponent(schema.name)}`, "DELETE");
      await reload();
    } catch (e) {
      showError(e);
    }
  };

  return (
    <>
      <PageHeader title="Schemas" description="Each schema gives a database table its own list and form.">
        <Button asChild>
          <Link href="/admin/schemas/edit">
            <Plus /> New schema
          </Link>
        </Button>
      </PageHeader>

      {error && <ErrorMessage>{error}</ErrorMessage>}
      {!schemas && !error && <Loading />}

      {schemas?.length === 0 && (
        <div className="rounded-lg border bg-card shadow-xs">
          <EmptyState icon={Database} title="No schemas yet">
            <p className="mb-5">
              Write your own, or load a small example shop to see how schemas work. The example only adds
              tables whose names start with &quot;example_&quot;.
            </p>
            <Button variant="outline" onClick={loadExample} disabled={loadingExample}>
              {loadingExample ? "Loading…" : "Load the example"}
            </Button>
          </EmptyState>
        </div>
      )}

      {!!schemas?.length && (
        <ul className="divide-y overflow-hidden rounded-lg border bg-card shadow-xs">
          {schemas.map((schema) => (
            <li key={schema.name} className="flex items-center gap-1 pr-3 transition-colors hover:bg-muted">
              <Link
                href={`/admin/data/${schema.name}`}
                className="group flex min-w-0 flex-1 items-center gap-4 p-4 focus-visible:-outline-offset-2"
              >
                <span className="rounded-md bg-accent p-2.5 text-accent-foreground">
                  <Table2 className="h-5 w-5" />
                </span>
                <span className="min-w-0">
                  <span className="font-medium group-hover:text-primary">{humanize(schema.name)}</span>
                  <span className="block truncate text-sm text-muted-foreground">{schema.description}</span>
                </span>
              </Link>
              <Badge variant="secondary" className="mr-2 hidden sm:inline-flex">{schema.type}</Badge>
              <Button asChild variant="ghost" size="icon">
                <Link href={`/admin/schemas/edit?name=${schema.name}`} aria-label={`Edit ${schema.name}`}>
                  <Pencil />
                </Link>
              </Button>
              <Button variant="ghostDestructive" size="icon" aria-label={`Remove ${schema.name}`} onClick={() => hide(schema)}>
                <Trash2 />
              </Button>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
