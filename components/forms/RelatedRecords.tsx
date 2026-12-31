"use client";

import { useState } from "react";
import { Controller, get, useFieldArray, useFormContext } from "react-hook-form";
import { ArrowDown, ArrowUp, ChevronDown, ChevronRight, Plus, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  asArray,
  displayField,
  emptyRecord,
  fieldsOf,
  findField,
  humanize,
  isVisible,
  primaryKey,
  referencedSchema,
} from "@/lib/schema";
import type { DataRecord, Relationship, Schema, SchemaMap } from "@/lib/types";
import { FieldInput } from "./FieldInput";
import { OptionSelect, useOptionLabels } from "./OptionSelect";

type Props = {
  schema: Schema;
  schemas: SchemaMap;
  rel: Relationship;
  path: string;
  isSaved: boolean;
  /** Schemas above this one, so that loops between schemas stop. */
  ancestors: string[];
};

export function RelatedRecords(props: Props) {
  const { schema, schemas, rel, path, isSaved, ancestors } = props;
  const { control } = useFormContext<DataRecord>();
  const target = schemas[rel.target_component];
  const title = humanize(rel.name);

  if (!target) {
    return (
      <Group title={title}>
        <p className="text-sm text-muted-foreground">
          The schema &quot;{rel.target_component}&quot; doesn&apos;t exist yet.
        </p>
      </Group>
    );
  }
  if (rel.type === "many-to-one") {
    const field = findField(schema, rel.source_field);
    return field ? (
      <Group title={title}>
        <FieldInput schema={schema} schemas={schemas} field={field} path={path} isSaved={isSaved} />
      </Group>
    ) : null;
  }
  if (rel.type === "many-to-many") {
    return (
      <Group title={title}>
        {rel.junction ? (
          <Controller
            name={path + rel.name}
            control={control}
            render={({ field }) => (
              <OptionSelect
                id={path + rel.name}
                target={target.name}
                labelField={rel.config?.display_field}
                value={asArray<string | number>(field.value).map(String)}
                onChange={field.onChange}
                multiple
                placeholder={`Add ${title.toLowerCase()}…`}
                disabled={rel.read_only}
              />
            )}
          />
        ) : (
          <p className="text-sm text-muted-foreground">Add a &quot;junction&quot; to this relationship to edit it.</p>
        )}
      </Group>
    );
  }
  if (ancestors.includes(target.name)) return null;
  return rel.type === "one-to-one" ? (
    <SingleChild {...props} target={target} title={title} />
  ) : (
    <ChildList {...props} target={target} title={title} />
  );
}

type ChildProps = Props & { target: Schema; title: string };

function SingleChild({ schema, schemas, rel, path, ancestors, target, title }: ChildProps) {
  const { watch, setValue } = useFormContext<DataRecord>();
  const name = path + rel.name;
  const item = watch(name);
  const set = (value: DataRecord | null) => setValue(name, value, { shouldDirty: true });

  return (
    <Group
      title={title}
      action={
        item
          ? !rel.read_only && rel.config?.allow_delete !== false && (
              <Button type="button" variant="ghost" size="sm" onClick={() => set(null)}>
                <Trash2 className="mr-2 h-4 w-4" /> Remove
              </Button>
            )
          : !rel.read_only && rel.config?.allow_create !== false && (
              <Button type="button" variant="outline" size="sm" onClick={() => set(emptyRecord(target))}>
                <Plus className="mr-2 h-4 w-4" /> Add {title}
              </Button>
            )
      }
    >
      {item ? (
        <ChildFields
          schema={target}
          schemas={schemas}
          rel={rel}
          path={`${name}.`}
          isSaved={!!item[primaryKey(target).name]}
          ancestors={[...ancestors, schema.name]}
        />
      ) : (
        <p className="text-sm text-muted-foreground">Nothing added yet.</p>
      )}
    </Group>
  );
}

function ChildList({ schema, schemas, rel, path, ancestors, target, title }: ChildProps) {
  const { control, watch, formState } = useFormContext<DataRecord>();
  const name = path + rel.name;
  const { fields, append, remove, move } = useFieldArray({ control, name, keyName: "_key" });
  const [open, setOpen] = useState<string | null>(null);
  const values: DataRecord[] = watch(name) ?? [];
  const canAdd =
    !rel.read_only &&
    rel.config?.allow_create !== false &&
    (!rel.config?.max_items || fields.length < rel.config.max_items);
  const canDelete = !rel.read_only && rel.config?.allow_delete !== false;
  const canSort = !rel.read_only && !!rel.config?.sort_field && fields.length > 1;

  return (
    <Group
      title={`${title} (${fields.length})`}
      action={
        canAdd && (
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => {
              append(emptyRecord(target), { shouldFocus: false });
              setOpen("last");
            }}
          >
            <Plus className="mr-2 h-4 w-4" /> Add entry
          </Button>
        )
      }
    >
      {fields.length === 0 && <p className="text-sm text-muted-foreground">Nothing added yet.</p>}
      <ul className="space-y-2">
        {fields.map((row, index) => {
          const key = row._key;
          // An entry with an error opens, so that the message can be seen.
          const isOpen =
            open === key ||
            (open === "last" && index === fields.length - 1) ||
            !!get(formState.errors, `${name}.${index}`);
          const item = values[index] ?? {};
          return (
            <li key={key} className="rounded-md border bg-background">
              <div className="flex items-center gap-1 p-2">
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  aria-expanded={isOpen}
                  onClick={() => setOpen(isOpen ? null : key)}
                  className="min-w-0 flex-1 justify-start"
                >
                  {isOpen ? <ChevronDown className="mr-2 h-4 w-4" /> : <ChevronRight className="mr-2 h-4 w-4" />}
                  <ChildTitle schema={target} schemas={schemas} rel={rel} item={item} fallback={`Entry ${index + 1}`} />
                </Button>
                {canSort && (
                  <>
                    <Button type="button" variant="ghost" size="icon" aria-label="Move up" disabled={index === 0} onClick={() => move(index, index - 1)}>
                      <ArrowUp className="h-4 w-4" />
                    </Button>
                    <Button type="button" variant="ghost" size="icon" aria-label="Move down" disabled={index === fields.length - 1} onClick={() => move(index, index + 1)}>
                      <ArrowDown className="h-4 w-4" />
                    </Button>
                  </>
                )}
                {canDelete && (
                  <Button type="button" variant="ghost" size="icon" aria-label={`Remove entry ${index + 1}`} onClick={() => remove(index)}>
                    <Trash2 className="h-4 w-4" />
                  </Button>
                )}
              </div>
              <div className={isOpen ? "border-t p-4" : "hidden"}>
                <ChildFields
                  schema={target}
                  schemas={schemas}
                  rel={rel}
                  path={`${name}.${index}.`}
                  isSaved={!!item[primaryKey(target).name]}
                  ancestors={[...ancestors, schema.name]}
                />
              </div>
            </li>
          );
        })}
      </ul>
    </Group>
  );
}

/** Names an entry; looks the name up when the display field is a foreign key. */
function ChildTitle({
  schema,
  schemas,
  rel,
  item,
  fallback,
}: {
  schema: Schema;
  schemas: SchemaMap;
  rel: Relationship;
  item: DataRecord;
  fallback: string;
}) {
  const name = rel.config?.display_field ?? displayField(schema);
  const field = findField(schema, name);
  const target = field && referencedSchema(schema, field, schemas);
  // "feature.name" reads a field of a related record.
  const value = name
    .split(".")
    .reduce<DataRecord | undefined>((v, key) => v?.[key], item) as unknown;
  const id = target && value ? String(value) : "";
  const [labels] = useOptionLabels(id ? target!.name : "", id ? [id] : [], field?.ui_config?.display_field);
  return <span className="truncate">{(id ? labels[id] : value ? String(value) : "") || fallback}</span>;
}

function ChildFields({ schema, schemas, rel, path, isSaved, ancestors }: Omit<Props, "rel"> & { rel: Relationship }) {
  const readOnly = rel.read_only || (isSaved && rel.config?.allow_edit === false);
  return (
    <fieldset disabled={readOnly} className="space-y-4">
      <div className="grid gap-4 sm:grid-cols-2">
        {fieldsOf(schema)
          .filter((f) => isVisible(f) && f.name !== rel.target_field)
          .map((field) => (
            <div key={field.name} className={(field.ui_config?.grid_cols ?? 1) > 1 ? "sm:col-span-2" : ""}>
              <FieldInput schema={schema} schemas={schemas} field={field} path={path} isSaved={isSaved} />
            </div>
          ))}
      </div>
      {schema.relationships
        ?.filter((r) => r.type !== "many-to-one")
        .map((r) => (
          <RelatedRecords key={r.name} schema={schema} schemas={schemas} rel={r} path={path} isSaved={isSaved} ancestors={ancestors} />
        ))}
    </fieldset>
  );
}

function Group({ title, action, children }: { title: string; action?: React.ReactNode; children: React.ReactNode }) {
  return (
    <section className="rounded-lg border bg-card p-4">
      <div className="mb-3 flex min-h-9 items-center justify-between gap-2">
        <h3 className="font-medium">{title}</h3>
        {action}
      </div>
      {children}
    </section>
  );
}
