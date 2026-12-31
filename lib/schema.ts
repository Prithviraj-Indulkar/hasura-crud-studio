// Helpers that both the server and the forms use.
import type {
  DataRecord,
  Field,
  FormSection,
  FormTab,
  Relationship,
  Schema,
  SchemaMap,
} from "./types";

export const fieldsOf = (schema: Schema) => schema.schema_definition.fields;

export const findField = (schema: Schema, name: string) =>
  fieldsOf(schema).find((f) => f.name === name);

export function primaryKey(schema: Schema): Field {
  const { table } = schema.schema_definition;
  const field =
    fieldsOf(schema).find((f) => f.primary_key) ??
    findField(schema, table.primary_key ?? "id");
  if (!field) throw new Error(`Schema "${schema.name}" has no primary key`);
  return field;
}

/** The field that names a record of this schema. */
export function displayField(schema: Schema): string {
  const candidates = [schema.schema_definition.table.display_field, "name", "title"];
  return (
    candidates.find((name) => name && findField(schema, name)) ??
    fieldsOf(schema).find((f) => f.type === "text" && !f.primary_key && !f.foreign_key)
      ?.name ??
    primaryKey(schema).name
  );
}

/** Children that live and die with their parent. */
export const isOwned = (rel: Relationship) =>
  rel.type === "one-to-many" || rel.type === "one-to-one";

export const asArray = <T>(value: T | T[] | null | undefined): T[] =>
  value == null ? [] : Array.isArray(value) ? value : [value];

/** Finds a schema by its name, its table or its Hasura root field. */
export function resolveSchema(schemas: SchemaMap, target: string): Schema | undefined {
  return (
    schemas[target] ??
    Object.values(schemas).find((s) => {
      const { table } = s.schema_definition;
      return table.hasura_table_name === target || table.name === target;
    })
  );
}

/** The schema that a foreign key field points to. */
export function referencedSchema(
  schema: Schema,
  field: Field,
  schemas: SchemaMap
): Schema | undefined {
  const rel = schema.relationships?.find(
    (r) => r.type === "many-to-one" && r.source_field === field.name
  );
  const target = rel?.target_component ?? field.foreign_key?.hasura_table;
  return target ? resolveSchema(schemas, target) : undefined;
}

export const humanize = (name: string) =>
  name
    .replace(/_/g, " ")
    .replace(/([a-z])([A-Z])/g, "$1 $2")
    .replace(/\b\w/g, (letter) => letter.toUpperCase());

export const fieldLabel = (field: Field) => field.ui_config?.label || humanize(field.name);

export const isVisible = (field: Field) =>
  !field.auto_generate && !field.ui_config?.hidden && field.ui_config?.widget !== "hidden";

/** False while a field's conditional_display hides it. */
export function isShown(field: Field, data: DataRecord): boolean {
  const condition = field.ui_config?.conditional_display;
  return !condition || data?.[condition.field] === condition.value;
}

/** Starting values for a new record. */
export function emptyRecord(schema: Schema, parentId?: string): DataRecord {
  const record: DataRecord = {};
  for (const field of fieldsOf(schema)) {
    if (field.auto_generate) continue;
    if (field.auto_populate?.source === "parent_context" && parentId) {
      record[field.name] = parentId;
    } else if (field.default !== undefined) {
      record[field.name] = field.default;
    } else if (field.type === "boolean") {
      record[field.name] = false;
    } else if (field.type === "text[]") {
      record[field.name] = [];
    } else {
      record[field.name] = null;
    }
  }
  for (const rel of schema.relationships ?? []) {
    if (rel.type === "one-to-many" || rel.type === "many-to-many") record[rel.name] = [];
    if (rel.type === "one-to-one") record[rel.name] = null;
  }
  return record;
}

/** The form's tabs, each with its sections and relationships. */
export function formTabs(
  schema: Schema
): { title: string; sections: FormSection[]; relationships: Relationship[] }[] {
  const layout = schema.ui_schema?.form_layout;
  const allSections: FormSection[] = layout?.sections?.length
    ? layout.sections
    : [
        {
          title: "General information",
          fields: fieldsOf(schema).filter(isVisible).map((f) => f.name),
          columns: 2,
        },
      ];
  const inSections = new Set(allSections.flatMap((s) => s.fields));
  // A foreign key already has a dropdown when a section lists its field.
  const relationships = (schema.relationships ?? []).filter(
    (rel) => rel.type !== "many-to-one" || !inSections.has(rel.source_field)
  );

  if (!layout?.tabs?.length) {
    return [{ title: "", sections: allSections, relationships }];
  }
  return layout.tabs.map((tab: FormTab) => ({
    title: tab.title,
    sections: allSections.filter((s) => tab.sections?.includes(s.title)),
    relationships: relationships.filter((r) => tab.relationships?.includes(r.name)),
  }));
}

/** Fills {field} placeholders; null while a field is still empty. */
export function previewUrl(schema: Schema, data: DataRecord): string | null {
  const config = schema.schema_definition.table.preview_url;
  if (!config?.template) return null;
  let missing = false;
  const path = config.template.replace(/\$?\{([^}]+)\}/g, (_, name: string) => {
    const value = data[name];
    if (value == null || value === "") missing = true;
    return encodeURIComponent(String(value ?? ""));
  });
  if (missing) return null;
  const url = config.base_url
    ? `${config.base_url.replace(/\/$/, "")}/${path.replace(/^\//, "")}`
    : path;
  return /^(https?:\/\/|\/)/.test(url) ? url : `https://${url}`;
}
