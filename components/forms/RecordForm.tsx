"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { FormProvider, useForm, useFormContext } from "react-hook-form";
import { toast } from "sonner";
import { PageHeader, Panel } from "@/components/PageParts";
import { ErrorMessage, Loading } from "@/components/PageState";
import { Button } from "@/components/ui/button";
import { api, messageOf } from "@/lib/client";
import { findField, formTabs, humanize, isVisible, previewUrl } from "@/lib/schema";
import type { DataRecord, Schema, SchemaMap } from "@/lib/types";
import { cn } from "@/lib/utils";
import { FieldInput } from "./FieldInput";
import { RelatedRecords } from "./RelatedRecords";

type Config = { schema: Schema; schemas: SchemaMap; data: DataRecord };
type Props = { schemaName: string; recordId?: string; parentId?: string };

/** Loads what the form needs, then shows it. */
export function RecordForm({ schemaName, recordId, parentId }: Props) {
  const [config, setConfig] = useState<Config | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    const query = new URLSearchParams({
      ...(recordId && { entityId: recordId }),
      ...(parentId && { parentId }),
    });
    api<Config>(`/api/forms/${schemaName}?${query}`)
      .then(setConfig)
      .catch((e) => setError(messageOf(e)));
  }, [schemaName, recordId, parentId]);

  if (error) return <ErrorMessage>{error}</ErrorMessage>;
  if (!config) return <Loading />;
  return <LoadedForm {...config} recordId={recordId} />;
}

function LoadedForm({ schema, schemas, data, recordId }: Config & { recordId?: string }) {
  const router = useRouter();
  const form = useForm<DataRecord>({ defaultValues: data, mode: "onSubmit" });
  const { isSubmitting, isDirty } = form.formState;
  const [activeTab, setActiveTab] = useState(0);
  const [saveError, setSaveError] = useState("");
  const tabs = formTabs(schema);
  const listUrl = `/admin/data/${schema.name}`;

  const save = form.handleSubmit(
    async (values) => {
      setSaveError("");
      try {
        if (recordId) await api(`/api/data/${schema.name}/${encodeURIComponent(recordId)}`, "PUT", values);
        else await api(`/api/data/${schema.name}`, "POST", values);
        toast.success(recordId ? "Changes saved" : "Record created");
        router.push(listUrl);
      } catch (error) {
        setSaveError(messageOf(error));
      }
    },
    (errors) => {
      // Open the first tab that has a problem.
      const tab = tabs.findIndex(
        (t) =>
          t.sections.some((s) => s.fields.some((name) => errors[name])) ||
          t.relationships.some((r) => errors[r.name] || errors[r.source_field])
      );
      if (tab >= 0) setActiveTab(tab);
      toast.error("Some fields need your attention");
    }
  );

  return (
    <FormProvider {...form}>
      <form onSubmit={save} noValidate className="space-y-6">
        <PageHeader
          title={`${recordId ? "Edit" : "New"} record in ${humanize(schema.name)}`}
          description={schema.schema_definition.table.preview_url && <PreviewLink schema={schema} />}
          back={{ href: listUrl, label: humanize(schema.name) }}
        />
        {tabs.length > 1 && (
          <div role="tablist" className="flex flex-wrap gap-1 border-b">
            {tabs.map((tab, index) => (
              <button
                key={tab.title}
                type="button"
                role="tab"
                aria-selected={index === activeTab}
                onClick={() => setActiveTab(index)}
                className={cn(
                  "-mb-px border-b-2 px-4 py-2 text-sm",
                  index === activeTab
                    ? "border-primary font-medium text-primary"
                    : "border-transparent text-muted-foreground hover:border-input hover:text-foreground"
                )}
              >
                {tab.title}
              </button>
            ))}
          </div>
        )}
        {tabs.map((tab, index) => (
          // Hidden tabs stay in the page, so that their fields are checked too.
          <div key={index} className={index === activeTab ? "space-y-6" : "hidden"}>
            {tab.sections.map((section) => {
              const columns = Math.min(section.columns ?? 1, 4);
              return (
                <Panel key={section.title} title={section.title}>
                  <div className={cn("grid gap-5", ["", "sm:grid-cols-2", "sm:grid-cols-3", "sm:grid-cols-4"][columns - 1])}>
                    {section.fields.map((name) => {
                      const field = findField(schema, name);
                      if (!field || !isVisible(field)) return null;
                      const span = Math.min(field.ui_config?.grid_cols ?? 1, columns);
                      return (
                        <div key={name} className={cn("min-w-0 empty:hidden", ["", "sm:col-span-2", "sm:col-span-3", "sm:col-span-4"][span - 1])}>
                          <FieldInput schema={schema} schemas={schemas} field={field} path="" isSaved={!!recordId} />
                        </div>
                      );
                    })}
                  </div>
                </Panel>
              );
            })}
            {tab.relationships.map((rel) => (
              <RelatedRecords key={rel.name} schema={schema} schemas={schemas} rel={rel} path="" isSaved={!!recordId} ancestors={[]} />
            ))}
          </div>
        ))}
        {saveError && <ErrorMessage>{saveError}</ErrorMessage>}
        <div className="sticky bottom-0 z-10 -mx-4 flex items-center justify-end gap-2 border-t bg-canvas px-4 py-3 sm:mx-0 sm:px-0">
          {isDirty && <span className="mr-auto text-sm text-muted-foreground">Unsaved changes</span>}
          <Button asChild variant="outline">
            <Link href={listUrl}>Cancel</Link>
          </Button>
          <Button type="submit" disabled={isSubmitting || (!!recordId && !isDirty)}>
            {isSubmitting ? "Saving…" : recordId ? "Save changes" : "Create"}
          </Button>
        </div>
      </form>
    </FormProvider>
  );
}

function PreviewLink({ schema }: { schema: Schema }) {
  const { watch } = useFormContext<DataRecord>();
  const config = schema.schema_definition.table.preview_url;
  if (!config) return null;
  const url = previewUrl(schema, watch());
  return (
    <>
      {config.label ?? "Preview"}:{" "}
      {url ? (
        <a href={url} target="_blank" rel="noopener noreferrer" className="break-all text-primary underline">
          {url}
        </a>
      ) : (
        "fill in the form to see the address"
      )}
    </>
  );
}
