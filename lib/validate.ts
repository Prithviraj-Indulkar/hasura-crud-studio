import { asArray, fieldLabel, fieldsOf, isOwned, isShown } from "./schema";
import type { DataRecord, Field, Schema, SchemaMap } from "./types";

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const isEmpty = (value: unknown) =>
  value == null || value === "" || (Array.isArray(value) && value.length === 0);

/** Checks one value. Returns a message, or undefined if it's fine. */
export function validateValue(field: Field, value: unknown): string | undefined {
  const label = fieldLabel(field);
  const rules = field.validation ?? {};
  if (isEmpty(value)) {
    return field.required && field.default === undefined ? `${label} is required` : undefined;
  }
  if (field.type === "integer" || field.type === "decimal") {
    const number = Number(value);
    if (Number.isNaN(number)) return `${label} must be a number`;
    if (field.type === "integer" && !Number.isInteger(number))
      return `${label} must be a whole number`;
    if (rules.min !== undefined && number < rules.min)
      return `${label} must be at least ${rules.min}`;
    if (rules.max !== undefined && number > rules.max)
      return `${label} must be at most ${rules.max}`;
  }
  if ((field.type === "json" || field.type === "jsonb") && typeof value === "string") {
    try {
      JSON.parse(value);
    } catch {
      return `${label} must be valid JSON`;
    }
  }
  if (Array.isArray(value)) {
    if (rules.max_items && value.length > rules.max_items)
      return `${label} can have at most ${rules.max_items} items`;
  } else if (typeof value === "string") {
    if (rules.min_length && value.length < rules.min_length)
      return `${label} must have at least ${rules.min_length} characters`;
    if (rules.max_length && value.length > rules.max_length)
      return `${label} can have at most ${rules.max_length} characters`;
    if (rules.pattern && !new RegExp(rules.pattern).test(value))
      return rules.custom_message || `${label} has an invalid format`;
    if (rules.email && !EMAIL.test(value)) return `${label} must be an email address`;
    if (rules.url && !/^https?:\/\/\S+$/.test(value))
      return `${label} must be a URL that starts with http:// or https://`;
  }
  const options = field.ui_config?.options;
  if (field.type === "enum" && options && !options.some((o) => o.value === value))
    return `${label} must be one of: ${options.map((o) => o.value).join(", ")}`;
}

/** Checks a record and its children. Skips columns that an update leaves out. */
export function validateRecord(
  schemas: SchemaMap,
  schema: Schema,
  data: DataRecord,
  isNew: boolean,
  parentKey?: string
): string[] {
  const errors: string[] = [];
  for (const field of fieldsOf(schema)) {
    if (field.auto_generate || field.primary_key || field.name === parentKey) continue;
    if (field.auto_populate?.source === "timestamp") continue;
    if (!isNew && data[field.name] === undefined) continue;
    if (!isShown(field, data)) continue;
    const error = validateValue(field, data[field.name]);
    if (error) errors.push(error);
  }
  for (const rel of schema.relationships ?? []) {
    const target = schemas[rel.target_component];
    if (!target || data[rel.name] === undefined) continue;
    const items = asArray(data[rel.name]);
    if (rel.config?.max_items && items.length > rel.config.max_items)
      errors.push(`${rel.name} can have at most ${rel.config.max_items} entries`);
    if (!isOwned(rel)) continue;
    items.forEach((item, index) => {
      const nested = validateRecord(schemas, target, item, true, rel.target_field);
      const where = rel.type === "one-to-one" ? rel.name : `${rel.name} ${index + 1}`;
      errors.push(...nested.map((message) => `${where}: ${message}`));
    });
  }
  return errors;
}

const NAME = /^[A-Za-z_][A-Za-z0-9_]*$/;
const FIELD_TYPES = [
  "uuid", "text", "text[]", "integer", "decimal", "boolean", "timestamp", "date",
  "time", "json", "jsonb", "enum", "file", "image", "document",
];

/** Checks a schema before it's saved. Names end up in SQL and GraphQL, so they're strict. */
export function validateSchema(schema: Schema): string[] {
  const errors: string[] = [];
  const checkName = (what: string, name: unknown) => {
    if (typeof name !== "string" || !NAME.test(name))
      errors.push(`${what} must use only letters, digits and underscores`);
  };

  if (!schema || typeof schema !== "object") return ["The schema must be a JSON object"];
  if (!/^[A-Za-z0-9_-]+$/.test(schema.name ?? ""))
    errors.push("name must use only letters, digits, underscores and hyphens");
  if (!["component", "page"].includes(schema.type))
    errors.push('type must be "component" or "page"');
  const table = schema.schema_definition?.table;
  const fields = schema.schema_definition?.fields;
  if (!table?.name) errors.push("schema_definition.table.name is required");
  else checkName("schema_definition.table.name", table.name);
  if (table?.schema) checkName("schema_definition.table.schema", table.schema);
  if (table?.hasura_table_name) checkName("hasura_table_name", table.hasura_table_name);
  if (!Array.isArray(fields) || fields.length === 0) {
    return [...errors, "schema_definition.fields needs at least one field"];
  }

  const names = new Set<string>();
  for (const field of fields) {
    checkName(`Field "${field.name}"`, field.name);
    if (names.has(field.name)) errors.push(`Field "${field.name}" is listed twice`);
    names.add(field.name);
    if (!FIELD_TYPES.includes(field.type))
      errors.push(`Field "${field.name}" has an unknown type: ${field.type}`);
    if (field.foreign_key) {
      checkName(`Foreign key table of "${field.name}"`, field.foreign_key.hasura_table);
      checkName(`Foreign key column of "${field.name}"`, field.foreign_key.column);
    }
    if (field.validation?.pattern) {
      try {
        new RegExp(field.validation.pattern);
      } catch {
        errors.push(`Field "${field.name}" has an invalid pattern`);
      }
    }
  }
  if (fields.filter((f) => f.primary_key).length !== 1)
    errors.push("Exactly one field must have primary_key: true");

  for (const rel of schema.relationships ?? []) {
    checkName(`Relationship "${rel.name}"`, rel.name);
    if (rel.graphql_field) checkName(`graphql_field of "${rel.name}"`, rel.graphql_field);
    if (names.has(rel.name))
      errors.push(`Relationship "${rel.name}" has the same name as a field`);
    if (!["one-to-one", "one-to-many", "many-to-one", "many-to-many"].includes(rel.type))
      errors.push(`Relationship "${rel.name}" has an unknown type: ${rel.type}`);
    if (!rel.target_component)
      errors.push(`Relationship "${rel.name}" needs a target_component`);
    checkName(`target_field of "${rel.name}"`, rel.target_field);
    if (!names.has(rel.source_field))
      errors.push(`source_field of "${rel.name}" isn't a field: ${rel.source_field}`);
    if (rel.config?.sort_field) checkName(`sort_field of "${rel.name}"`, rel.config.sort_field);
    if (rel.type === "many-to-many") {
      checkName(`junction.table of "${rel.name}"`, rel.junction?.table);
      checkName(`junction.source_field of "${rel.name}"`, rel.junction?.source_field);
      checkName(`junction.target_field of "${rel.name}"`, rel.junction?.target_field);
    }
  }
  return errors;
}
