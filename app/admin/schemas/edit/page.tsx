"use client";

import { Suspense, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { toast } from "sonner";
import { ErrorMessage, Loading } from "@/components/PageState";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { api, messageOf } from "@/lib/client";
import type { Schema } from "@/lib/types";

const STARTER: Schema = {
  name: "articles",
  type: "component",
  description: "Blog articles",
  schema_definition: {
    table: { name: "articles", display_field: "title" },
    fields: [
      { name: "id", type: "text", primary_key: true, auto_generate: true },
      { name: "title", type: "text", required: true, validation: { max_length: 200 } },
      { name: "body", type: "text", ui_config: { widget: "rich_text" } },
      { name: "published", type: "boolean", default: false },
      { name: "created_at", type: "timestamp", auto_generate: true },
    ],
  },
  relationships: [],
};

export default function EditSchemaPage() {
  return (
    <Suspense fallback={<Loading />}>
      <Editor />
    </Suspense>
  );
}

function Editor() {
  const router = useRouter();
  const name = useSearchParams().get("name");
  const [text, setText] = useState(name ? "" : JSON.stringify(STARTER, null, 2));
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!name) return;
    api<Schema>(`/api/schemas?name=${encodeURIComponent(name)}`)
      .then((schema) => {
        const shown: Partial<Schema> = { ...schema };
        delete shown.id;
        delete shown.updated_at;
        setText(JSON.stringify(shown, null, 2));
      })
      .catch((e) => setError(messageOf(e)));
  }, [name]);

  const save = async () => {
    setError("");
    let schema: Schema;
    try {
      schema = JSON.parse(text);
    } catch (e) {
      setError(`This isn't valid JSON: ${messageOf(e)}`);
      return;
    }
    setSaving(true);
    try {
      await api("/api/schemas", "POST", schema);
      toast.success("Schema saved");
      router.push(`/admin/data/${schema.name}`);
    } catch (e) {
      setError(messageOf(e));
      setSaving(false);
    }
  };

  return (
    <>
      <div>
        <h1 className="text-2xl font-semibold">{name ? `Edit ${name}` : "New schema"}</h1>
        <p className="text-sm text-muted-foreground">
          Saving creates the table if it doesn&apos;t exist and adds any missing columns. It never
          removes or changes a column.
        </p>
      </div>
      <Textarea
        aria-label="Schema as JSON"
        spellCheck={false}
        value={text}
        onChange={(e) => setText(e.target.value)}
        className="h-[60vh] bg-background font-mono text-sm"
      />
      {error && <ErrorMessage>{error}</ErrorMessage>}
      <div className="flex justify-end gap-2">
        <Button asChild variant="ghost">
          <Link href="/admin/schemas">Cancel</Link>
        </Button>
        <Button onClick={save} disabled={saving || !text}>
          {saving ? "Saving…" : "Save schema"}
        </Button>
      </div>
    </>
  );
}
