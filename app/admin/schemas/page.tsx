"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Pencil, Plus, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { ErrorMessage, Loading } from "@/components/PageState";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { api, messageOf, showError } from "@/lib/client";
import { humanize } from "@/lib/schema";
import type { Schema } from "@/lib/types";

export default function SchemasPage() {
  const [schemas, setSchemas] = useState<Schema[] | null>(null);
  const [error, setError] = useState("");
  const [loadingExample, setLoadingExample] = useState(false);

  const load = () =>
    api<Schema[]>("/api/schemas")
      .then(setSchemas)
      .catch((e) => setError(messageOf(e)));
  useEffect(() => {
    load();
  }, []);

  const loadExample = async () => {
    setLoadingExample(true);
    try {
      await api("/api/schemas/example", "POST");
      toast.success("Example loaded");
      await load();
    } catch (e) {
      showError(e);
    } finally {
      setLoadingExample(false);
    }
  };

  const hide = async (schema: Schema) => {
    if (!confirm(`Remove "${schema.name}" from the list? Its table and records stay in the database.`)) return;
    try {
      await api(`/api/schemas?name=${encodeURIComponent(schema.name)}`, "DELETE");
      await load();
    } catch (e) {
      showError(e);
    }
  };

  return (
    <>
      <div className="flex items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold">Schemas</h1>
          <p className="text-sm text-muted-foreground">Each schema gives a database table its own list and form.</p>
        </div>
        <Button asChild>
          <Link href="/admin/schemas/edit">
            <Plus className="mr-2 h-4 w-4" /> New schema
          </Link>
        </Button>
      </div>

      {error && <ErrorMessage>{error}</ErrorMessage>}
      {!schemas && !error && <Loading />}

      {schemas?.length === 0 && (
        <div className="rounded-lg border bg-card p-10 text-center">
          <h2 className="font-medium">No schemas yet</h2>
          <p className="mx-auto mb-4 mt-1 max-w-md text-sm text-muted-foreground">
            Write your own, or load a small example shop to see how schemas work. The example only adds
            tables whose names start with &quot;example_&quot;.
          </p>
          <Button variant="outline" onClick={loadExample} disabled={loadingExample}>
            {loadingExample ? "Loading…" : "Load the example"}
          </Button>
        </div>
      )}

      {!!schemas?.length && (
        <ul className="divide-y rounded-lg border bg-card">
          {schemas.map((schema) => (
            <li key={schema.name} className="flex items-center gap-3 p-4">
              <Link href={`/admin/data/${schema.name}`} className="min-w-0 flex-1 hover:underline">
                <span className="font-medium">{humanize(schema.name)}</span>
                <span className="block truncate text-sm text-muted-foreground">{schema.description}</span>
              </Link>
              <Badge variant="secondary">{schema.type}</Badge>
              <Button asChild variant="ghost" size="icon">
                <Link href={`/admin/schemas/edit?name=${schema.name}`} aria-label={`Edit ${schema.name}`}>
                  <Pencil className="h-4 w-4" />
                </Link>
              </Button>
              <Button variant="ghost" size="icon" aria-label={`Remove ${schema.name}`} onClick={() => hide(schema)}>
                <Trash2 className="h-4 w-4" />
              </Button>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
