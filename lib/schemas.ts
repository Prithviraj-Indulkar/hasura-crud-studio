import { randomBytes } from "crypto";
import { ApiError, graphql } from "./hasura";
import { ensureCoreTables, ensureTable, syncHasura } from "./database";
import { validateSchema } from "./validate";
import type { Schema, SchemaMap } from "./types";

export const newId = () => randomBytes(8).toString("hex");

const COLUMNS = `id name schema_type version schema_definition relationships ui_schema
  description is_active updated_at`;

/** The latest version of every schema, hidden ones included. */
export async function loadSchemas(): Promise<SchemaMap> {
  await ensureCoreTables();
  const { rows } = await graphql(
    `query { rows: cms_config_page_schemas(order_by: [{name: asc}, {version: desc}]) { ${COLUMNS} } }`
  );
  const schemas: SchemaMap = {};
  for (const { schema_type, ...row } of rows) {
    schemas[row.name] ??= { ...row, type: schema_type, relationships: row.relationships ?? [] };
  }
  return schemas;
}

export function getSchema(schemas: SchemaMap, name: string): Schema {
  const schema = Object.hasOwn(schemas, name) ? schemas[name] : undefined;
  if (!schema) throw new ApiError(404, `There is no schema named "${name}"`);
  return schema;
}

/** Saves a schema, and creates or extends its table to match. */
export async function saveSchema(input: Schema): Promise<Schema> {
  const errors = validateSchema(input);
  if (errors.length) throw new ApiError(400, errors.join(". "));

  const schemas = await loadSchemas();
  const schema: Schema = { ...input, version: input.version ?? schemas[input.name]?.version ?? "1.0" };
  schemas[schema.name] = schema;
  await ensureTable(schema, schemas);

  const object = {
    schema_type: schema.type,
    schema_definition: schema.schema_definition,
    relationships: schema.relationships ?? [],
    ui_schema: schema.ui_schema ?? {},
    description: schema.description ?? null,
    is_active: schema.is_active ?? true,
    updated_at: new Date().toISOString(),
  };
  const { updated } = await graphql(
    `mutation ($name: String!, $version: String!, $set: cms_config_page_schemas_set_input!) {
      updated: update_cms_config_page_schemas(
        where: {name: {_eq: $name}, version: {_eq: $version}}, _set: $set
      ) { affected_rows }
    }`,
    { name: schema.name, version: schema.version, set: object }
  );
  if (updated.affected_rows === 0) {
    await graphql(
      `mutation ($object: cms_config_page_schemas_insert_input!) {
        insert_cms_config_page_schemas_one(object: $object) { id }
      }`,
      { object: { ...object, id: newId(), name: schema.name, version: schema.version } }
    );
  }
  await syncHasura(schemas);
  return schema;
}

/** Hides a schema. Its table and records stay. */
export async function hideSchema(name: string) {
  await ensureCoreTables();
  const { hidden } = await graphql(
    `mutation ($name: String!) {
      hidden: update_cms_config_page_schemas(
        where: {name: {_eq: $name}}, _set: {is_active: false}
      ) { affected_rows }
    }`,
    { name }
  );
  if (hidden.affected_rows === 0) throw new ApiError(404, `There is no schema named "${name}"`);
}
