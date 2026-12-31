"use client";

import { Controller, useFormContext } from "react-hook-form";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { asArray, fieldLabel, referencedSchema } from "@/lib/schema";
import { validateValue } from "@/lib/validate";
import type { DataRecord, Field, Schema, SchemaMap } from "@/lib/types";
import { FileInput } from "./FileInput";
import { OptionSelect } from "./OptionSelect";
import { RichText } from "./RichText";
import { TextList } from "./TextList";

const FILE_WIDGETS = ["file_upload", "media_picker", "image_upload"];

/** Which input to show: the widget from the schema, or the usual one for the type. */
function inputKind(field: Field, isReference: boolean): string {
  const widget = field.ui_config?.widget;
  if (FILE_WIDGETS.includes(widget ?? "") || ["file", "image", "document"].includes(field.type))
    return "file";
  if (field.type === "text[]") return "list";
  if (isReference) return "reference";
  if (widget === "textarea" || widget === "rich_text") return widget;
  if (widget === "select") return "enum";
  return field.type;
}

/** 2026-01-31T10:00 in the person's own time zone, which is what the input wants. */
function toLocalInput(value: string | null) {
  const date = value ? new Date(value) : null;
  if (!date || Number.isNaN(date.getTime())) return "";
  return new Date(date.getTime() - date.getTimezoneOffset() * 60000).toISOString().slice(0, 16);
}

type Props = {
  schema: Schema;
  schemas: SchemaMap;
  field: Field;
  /** Where the record sits in the form, such as "features.0."; empty for the main record. */
  path: string;
  /** The record is already saved. */
  isSaved: boolean;
};

export function FieldInput({ schema, schemas, field, path, isSaved }: Props) {
  const { control, watch } = useFormContext<DataRecord>();
  const condition = field.ui_config?.conditional_display;
  if (condition && watch(path + condition.field) !== condition.value) return null;

  const name = path + field.name;
  const label = fieldLabel(field);
  const target = referencedSchema(schema, field, schemas);
  const kind = inputKind(field, !!target);
  const { placeholder, help_text, options } = field.ui_config ?? {};
  const disabled =
    field.ui_config?.readonly || (isSaved && (field.readonly || field.primary_key)) || false;

  return (
    <Controller
      name={name}
      control={control}
      rules={{ validate: (value) => validateValue(field, value) ?? true }}
      render={({ field: input, fieldState }) => {
        const { value, onChange } = input;
        const common = {
          id: name,
          name,
          ref: input.ref,
          onBlur: input.onBlur,
          disabled,
          placeholder,
          "aria-invalid": fieldState.invalid,
        };
        const simple = (type: string, extra = {}) => (
          <Input
            {...common}
            type={type}
            value={value ?? ""}
            onChange={(e) => onChange(e.target.value === "" ? null : e.target.value)}
            {...extra}
          />
        );

        let element;
        switch (kind) {
          case "file":
            element = (
              <FileInput
                id={name}
                value={asArray<string>(value).filter(Boolean)}
                onChange={(urls) => onChange(field.type === "text[]" ? urls : (urls[0] ?? null))}
                multiple={field.type === "text[]"}
                accept={field.validation?.file_types ?? (field.type === "image" ? ["image/*"] : undefined)}
                maxFileSize={field.validation?.file_size}
                disabled={disabled}
              />
            );
            break;
          case "list":
            element = (
              <TextList
                value={value}
                onChange={onChange}
                richText={field.ui_config?.widget === "rich_text"}
                placeholder={placeholder}
                maxItems={field.validation?.max_items}
                disabled={disabled}
              />
            );
            break;
          case "reference":
            element = (
              <OptionSelect
                id={name}
                target={target!.name}
                labelField={field.ui_config?.display_field}
                value={value == null ? [] : [String(value)]}
                onChange={([chosen]) => onChange(chosen ?? null)}
                placeholder={placeholder}
                disabled={disabled}
              />
            );
            break;
          case "rich_text":
            element = <RichText value={value} onChange={onChange} placeholder={placeholder} disabled={disabled} />;
            break;
          case "textarea":
            element = <Textarea {...common} value={value ?? ""} onChange={(e) => onChange(e.target.value)} />;
            break;
          case "json":
          case "jsonb":
            element = (
              <Textarea
                {...common}
                className="min-h-32 font-mono text-sm"
                value={value == null ? "" : typeof value === "string" ? value : JSON.stringify(value, null, 2)}
                onChange={(e) => onChange(e.target.value || null)}
              />
            );
            break;
          case "boolean":
            return (
              <div className="space-y-1 pt-6">
                <div className="flex items-center gap-2">
                  <Checkbox id={name} checked={!!value} onCheckedChange={(c) => onChange(c === true)} disabled={disabled} />
                  <Label htmlFor={name}>{label}</Label>
                </div>
                {help_text && <p className="text-xs text-muted-foreground">{help_text}</p>}
              </div>
            );
          case "enum":
            element = (
              <Select value={value ?? ""} onValueChange={(v) => v && onChange(v)} disabled={disabled}>
                <SelectTrigger id={name} className="w-full" aria-invalid={fieldState.invalid}>
                  <SelectValue placeholder={placeholder || "Select…"} />
                </SelectTrigger>
                <SelectContent>
                  {options?.map((option) => (
                    <SelectItem key={option.value} value={option.value}>
                      {option.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            );
            break;
          case "integer":
          case "decimal":
            element = simple("number", { step: kind === "integer" ? 1 : "any" });
            break;
          case "timestamp":
            element = simple("datetime-local", {
              value: toLocalInput(value),
              onChange: (e: React.ChangeEvent<HTMLInputElement>) =>
                onChange(e.target.value ? new Date(e.target.value).toISOString() : null),
            });
            break;
          case "date":
          case "time":
            element = simple(kind);
            break;
          default:
            element = <Input {...common} value={value ?? ""} onChange={(e) => onChange(e.target.value)} />;
        }

        return (
          <div className="space-y-2">
            <Label htmlFor={name}>
              {label}
              {field.required && <span className="text-destructive"> *</span>}
            </Label>
            {element}
            {help_text && <p className="text-xs text-muted-foreground">{help_text}</p>}
            {fieldState.error && (
              <p role="alert" className="text-sm text-destructive">
                {fieldState.error.message}
              </p>
            )}
          </div>
        );
      }}
    />
  );
}
