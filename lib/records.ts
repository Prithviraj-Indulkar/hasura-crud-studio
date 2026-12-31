// Reads and writes the records of any schema. Each save or delete is one GraphQL
// mutation, which Hasura runs as one transaction: it all happens, or none of it.
import { randomUUID } from "crypto";
import { ApiError, graphql } from "./hasura";
import { newId } from "./schemas";
import { validateRecord } from "./validate";
import {
  asArray,
  displayField,
  fieldsOf,
  findField,
  isOwned,
  primaryKey,
  resolveSchema,
} from "./schema";
import type { DataRecord, Field, Relationship, Schema, SchemaMap } from "./types";

function rootField(schema: Schema) {
  const { table } = schema.schema_definition;
  if (table.hasura_table_name) return table.hasura_table_name;
  return !table.schema || table.schema === "public" ? table.name : `${table.schema}_${table.name}`;
}

/** The label field of a relationship's target, if it's a plain column. */
function labelField(target: Schema, rel?: Relationship) {
  const configured = rel?.config?.display_field;
  return configured && findField(target, configured) ? configured : displayField(target);
}

export function assertAllowed(schema: Schema, operation: "create" | "read" | "update" | "delete") {
  if (schema.schema_definition.operations?.[operation] === false)
    throw new ApiError(403, `"${schema.name}" doesn't allow ${operation}`);
}

// ---------------------------------------------------------------- reading

/** Selects a record's columns and relationships, keyed by relationship name. */
function selection(schemas: SchemaMap, schema: Schema, ancestors: string[] = []): string {
  const path = [...ancestors, schema.name];
  const parts = fieldsOf(schema).map((f) => f.name);
  for (const rel of schema.relationships ?? []) {
    const target = schemas[rel.target_component];
    if (!target) continue;
    const alias = `${rel.name}: ${rel.graphql_field ?? rel.name}`;
    if (rel.type === "many-to-one") {
      parts.push(`${alias} { ${primaryKey(target).name} ${labelField(target, rel)} }`);
    } else if (rel.type === "many-to-many") {
      if (rel.junction) parts.push(`${alias} { ${rel.junction.target_field} }`);
    } else if (!path.includes(target.name)) {
      const order =
        rel.type === "one-to-many" && rel.config?.sort_field
          ? `(order_by: {${rel.config.sort_field}: asc})`
          : "";
      parts.push(`${alias}${order} { ${selection(schemas, target, path)} }`);
    }
  }
  return parts.join(" ");
}

/** Turns the rows of link tables into lists of ids. */
function flattenLinks(schemas: SchemaMap, schema: Schema, record: DataRecord): DataRecord {
  for (const rel of schema.relationships ?? []) {
    const value = record[rel.name];
    if (value == null) continue;
    if (rel.type === "many-to-many")
      record[rel.name] = value.map((row: DataRecord) => row[rel.junction!.target_field]);
    else if (isOwned(rel))
      asArray(value).forEach((item) => flattenLinks(schemas, schemas[rel.target_component], item));
  }
  return record;
}

export async function getRecord(schemas: SchemaMap, schema: Schema, id: string) {
  const root = rootField(schema);
  const { rows } = await graphql(
    `query ($where: ${root}_bool_exp!) {
      rows: ${root}(where: $where, limit: 1) { ${selection(schemas, schema)} }
    }`,
    { where: { [primaryKey(schema).name]: { _eq: id } } }
  );
  if (!rows[0]) throw new ApiError(404, "Record not found");
  return flattenLinks(schemas, schema, rows[0]);
}

export function listColumns(schema: Schema): string[] {
  const configured = schema.ui_schema?.list_view?.columns;
  const names = configured?.length
    ? configured
    : fieldsOf(schema)
        .filter((f) => !f.ui_config?.hidden && !f.primary_key)
        .slice(0, 5)
        .map((f) => f.name);
  return names.filter(
    (name) => findField(schema, name) || schema.relationships?.some((r) => r.name === name)
  );
}

export async function listRecords(schemas: SchemaMap, schema: Schema, params: URLSearchParams) {
  const page = Math.max(1, Number(params.get("page")) || 1);
  const pageSize = Math.min(100, Math.max(1, Number(params.get("pageSize")) || 10));
  const search = params.get("search")?.trim();
  const view = schema.ui_schema?.list_view;
  const root = rootField(schema);
  const pk = primaryKey(schema).name;

  const columns = [pk];
  for (const name of listColumns(schema)) {
    if (findField(schema, name)) {
      columns.push(name);
      continue;
    }
    const rel = schema.relationships!.find((r) => r.name === name)!;
    const target = schemas[rel.target_component];
    const alias = `${rel.name}: ${rel.graphql_field ?? rel.name}`;
    if (rel.type === "many-to-many") {
      if (rel.junction) columns.push(`${alias} { ${rel.junction.target_field} }`);
    } else if (target) {
      columns.push(`${alias} { ${primaryKey(target).name} ${labelField(target, rel)} }`);
    }
  }

  const where: DataRecord = {};
  if (search) {
    const searchable = fieldsOf(schema).filter(
      (f) =>
        f.type === "text" &&
        (view?.searchable_columns?.includes(f.name) ??
          ["name", "title", "description"].includes(f.name))
    );
    const names = searchable.length ? searchable.map((f) => f.name) : [displayField(schema)];
    const pattern = `%${search.replace(/[\\%_]/g, "\\$&")}%`;
    where._or = names.map((name) => ({ [name]: { _ilike: pattern } }));
  }

  const requested = params.get("sort");
  const sort =
    requested && findField(schema, requested)
      ? { field: requested, direction: params.get("direction") === "desc" ? "desc" : "asc" }
      : (view?.default_sort ??
        (findField(schema, "created_at")
          ? { field: "created_at", direction: "desc" }
          : { field: pk, direction: "asc" }));

  const { rows, total } = await graphql(
    `query ($where: ${root}_bool_exp!, $order: [${root}_order_by!], $limit: Int, $offset: Int) {
      rows: ${root}(where: $where, order_by: $order, limit: $limit, offset: $offset) {
        ${[...new Set(columns)].join(" ")}
      }
      total: ${root}_aggregate(where: $where) { aggregate { count } }
    }`,
    {
      where,
      // The key breaks ties, so that pages never repeat or skip a record.
      order: [{ [sort.field]: sort.direction }, ...(sort.field === pk ? [] : [{ [pk]: "asc" }])],
      limit: pageSize,
      offset: (page - 1) * pageSize,
    }
  );
  return { schema, columns: listColumns(schema), data: rows, total: total.aggregate.count, page, pageSize };
}

/** Records of a schema as dropdown options, by search text or by ids. */
export async function listOptions(schemas: SchemaMap, target: string, params: URLSearchParams) {
  const schema = resolveSchema(schemas, target);
  if (!schema) throw new ApiError(404, `There is no schema or table named "${target}"`);
  const root = rootField(schema);
  const value = primaryKey(schema).name;
  const requested = params.get("labelField");
  const label = requested && findField(schema, requested) ? requested : displayField(schema);
  const ids = params.get("ids")?.split(",").filter(Boolean);
  const search = params.get("search")?.trim();

  const where: DataRecord = {};
  if (ids) where[value] = { _in: ids };
  else if (search && ["text", "enum"].includes(findField(schema, label)!.type))
    where[label] = { _ilike: `%${search.replace(/[\\%_]/g, "\\$&")}%` };

  const { rows } = await graphql(
    `query ($where: ${root}_bool_exp!, $order: [${root}_order_by!], $limit: Int) {
      rows: ${root}(where: $where, order_by: $order, limit: $limit) { value: ${value} label: ${label} }
    }`,
    { where, order: [{ [label]: "asc" }], limit: ids?.length ?? 50 }
  );
  return rows.map((row: DataRecord) => ({
    value: String(row.value),
    label: String(row.label ?? row.value),
  }));
}

// ---------------------------------------------------------------- writing

/** Collects steps and sends them as one mutation. */
class Mutation {
  private declarations: string[] = [];
  private steps: string[] = [];
  private variables: DataRecord = {};

  private variable(type: string, value: unknown) {
    const name = `v${this.declarations.length}`;
    this.declarations.push(`$${name}: ${type}`);
    this.variables[name] = value;
    return `$${name}`;
  }
  insert(root: string, object: DataRecord, returning = "affected_rows") {
    const objects = this.variable(`[${root}_insert_input!]!`, [object]);
    this.steps.push(`s${this.steps.length}: insert_${root}(objects: ${objects}) { ${returning} }`);
  }
  update(root: string, where: DataRecord, set: DataRecord) {
    if (Object.keys(set).length === 0) return;
    const args = `where: ${this.variable(`${root}_bool_exp!`, where)}, _set: ${this.variable(`${root}_set_input!`, set)}`;
    this.steps.push(`s${this.steps.length}: update_${root}(${args}) { affected_rows }`);
  }
  delete(root: string, where: DataRecord) {
    const filter = this.variable(`${root}_bool_exp!`, where);
    this.steps.push(`s${this.steps.length}: delete_${root}(where: ${filter}) { affected_rows }`);
  }
  async run() {
    if (this.steps.length === 0) return {};
    return graphql(
      `mutation (${this.declarations.join(", ")}) { ${this.steps.join("\n")} }`,
      this.variables
    );
  }
}

/** Converts a form value to what the column expects. */
function toColumn(field: Field, value: unknown) {
  if (value === "" && field.type !== "text") return null;
  if (value == null) return null;
  if (field.type === "integer" || field.type === "decimal") return Number(value);
  if ((field.type === "json" || field.type === "jsonb") && typeof value === "string")
    return JSON.parse(value);
  // An optional text that was never filled in stays empty rather than "".
  if (value === "" && !field.required) return null;
  return value;
}

function columnsOf(schema: Schema, data: DataRecord, isNew: boolean, parentKey?: string) {
  const columns: DataRecord = {};
  for (const field of fieldsOf(schema)) {
    if (field.primary_key || field.name === parentKey) continue;
    if (field.auto_populate?.source === "timestamp") {
      columns[field.name] = new Date().toISOString();
      continue;
    }
    if (field.auto_generate || data[field.name] === undefined) continue;
    if (!isNew && (field.readonly || field.ui_config?.readonly)) continue;
    const value = toColumn(field, data[field.name]);
    // Let the database fill in its default on create.
    if (isNew && value === null) continue;
    columns[field.name] = value;
  }
  return columns;
}

/** Builds a new record with its children, for one nested insert. */
function insertObject(schemas: SchemaMap, schema: Schema, data: DataRecord, parentKey?: string) {
  const pk = primaryKey(schema);
  const object = columnsOf(schema, data, true, parentKey);
  if (!pk.auto_generate && data[pk.name]) object[pk.name] = data[pk.name];
  else if (pk.type === "uuid") object[pk.name] = randomUUID();
  else if (pk.type === "text") object[pk.name] = newId();

  for (const rel of schema.relationships ?? []) {
    const target = schemas[rel.target_component];
    const items = asArray(data[rel.name]);
    if (!target || rel.type === "many-to-one" || rel.read_only || items.length === 0) continue;
    const name = rel.graphql_field ?? rel.name;
    if (rel.type === "many-to-many") {
      if (!rel.junction) continue;
      object[name] = { data: items.map((id) => ({ [rel.junction!.target_field]: id })) };
      continue;
    }
    const children = items.map((item, index) =>
      insertObject(schemas, target, ordered(rel, item, index), rel.target_field)
    );
    object[name] = { data: rel.type === "one-to-one" ? children[0] : children };
  }
  return object;
}

const ordered = (rel: Relationship, item: DataRecord, index: number) =>
  rel.config?.sort_field ? { ...item, [rel.config.sort_field]: index } : item;

function updateTree(
  mutation: Mutation,
  schemas: SchemaMap,
  schema: Schema,
  data: DataRecord,
  existing: DataRecord,
  parentKey?: string
) {
  const pk = primaryKey(schema).name;
  mutation.update(
    rootField(schema),
    { [pk]: { _eq: existing[pk] } },
    columnsOf(schema, data, false, parentKey)
  );

  for (const rel of schema.relationships ?? []) {
    const target = schemas[rel.target_component];
    // Relationships that weren't loaded or weren't sent stay as they are.
    if (!target || rel.type === "many-to-one" || rel.read_only) continue;
    if (data[rel.name] === undefined || existing[rel.name] === undefined) continue;
    const parentValue = existing[rel.source_field];

    if (rel.type === "many-to-many") {
      const { table, source_field, target_field } = rel.junction!;
      const root = junctionRoot(schema, table);
      const before = existing[rel.name].map(String);
      const after = [...new Set(asArray(data[rel.name]).map(String))];
      const removed = before.filter((id: string) => !after.includes(id));
      if (removed.length)
        mutation.delete(root, { [source_field]: { _eq: parentValue }, [target_field]: { _in: removed } });
      for (const id of after.filter((id) => !before.includes(id)))
        mutation.insert(root, { [source_field]: parentValue, [target_field]: id });
      continue;
    }

    const childKey = primaryKey(target).name;
    const before = asArray<DataRecord>(existing[rel.name]);
    const after = asArray<DataRecord>(data[rel.name]);
    const kept = new Set(after.map((item) => item[childKey]).filter(Boolean));
    for (const item of before) {
      if (!kept.has(item[childKey])) deleteTree(mutation, schemas, target, item);
    }
    after.forEach((raw, index) => {
      const item = ordered(rel, raw, index);
      const match = before.find((b) => b[childKey] === item[childKey]);
      if (match) {
        updateTree(mutation, schemas, target, item, match, rel.target_field);
      } else {
        mutation.insert(rootField(target), {
          ...insertObject(schemas, target, item, rel.target_field),
          [rel.target_field]: parentValue,
        });
      }
    });
  }
}

const junctionRoot = (schema: Schema, table: string) => {
  const pg = schema.schema_definition.table.schema;
  return !pg || pg === "public" ? table : `${pg}_${table}`;
};

/** Deletes a loaded record after its children. */
function deleteTree(mutation: Mutation, schemas: SchemaMap, schema: Schema, record: DataRecord) {
  for (const rel of schema.relationships ?? []) {
    const target = schemas[rel.target_component];
    const items = asArray(record[rel.name]);
    if (!target || items.length === 0) continue;
    if (rel.type === "many-to-many") {
      mutation.delete(junctionRoot(schema, rel.junction!.table), {
        [rel.junction!.source_field]: { _eq: record[rel.source_field] },
      });
    } else if (isOwned(rel)) {
      items.forEach((item) => deleteTree(mutation, schemas, target, item));
    }
  }
  const pk = primaryKey(schema).name;
  mutation.delete(rootField(schema), { [pk]: { _eq: record[pk] } });
}

/** Creates a record, or updates it if there's an id. Returns the saved record's id. */
export async function saveRecord(schemas: SchemaMap, schema: Schema, data: DataRecord, id?: string) {
  assertAllowed(schema, id ? "update" : "create");
  if (!data || typeof data !== "object" || Array.isArray(data))
    throw new ApiError(400, "Send the record as a JSON object");
  const existing = id ? await getRecord(schemas, schema, id) : undefined;
  const errors = validateRecord(schemas, schema, data, !existing);
  if (errors.length) throw new ApiError(400, errors.join(". "));

  const pk = primaryKey(schema).name;
  const mutation = new Mutation();
  if (existing) {
    updateTree(mutation, schemas, schema, data, existing);
    await mutation.run();
    return { [pk]: existing[pk] };
  }
  mutation.insert(rootField(schema), insertObject(schemas, schema, data), `returning { ${pk} }`);
  const result = await mutation.run();
  return result.s0.returning[0];
}

/** What a delete would take with it, as { schema name: count }. */
function countChildren(schemas: SchemaMap, schema: Schema, record: DataRecord, protectedOnly: boolean) {
  const counts: Record<string, number> = {};
  for (const rel of (schema.relationships ?? []).filter(isOwned)) {
    const target = schemas[rel.target_component];
    const items = asArray<DataRecord>(record[rel.name]);
    if (!target || items.length === 0) continue;
    if (!protectedOnly || rel.cascade_delete === false)
      counts[target.name] = (counts[target.name] ?? 0) + items.length;
    for (const item of items) {
      const nested = countChildren(schemas, target, item, protectedOnly);
      for (const [name, count] of Object.entries(nested)) counts[name] = (counts[name] ?? 0) + count;
    }
  }
  return counts;
}

const describe = (counts: Record<string, number>) =>
  Object.entries(counts)
    .map(([name, count]) => `${count} ${name}`)
    .join(", ");

export async function deleteRecord(schemas: SchemaMap, schema: Schema, id: string, cascade: boolean) {
  assertAllowed(schema, "delete");
  const record = await getRecord(schemas, schema, id);
  const blocked = describe(countChildren(schemas, schema, record, true));
  if (blocked) throw new ApiError(400, `Delete these first: ${blocked}`);
  const children = describe(countChildren(schemas, schema, record, false));
  if (children && !cascade)
    throw new ApiError(409, `This record still has ${children}. Deleting it deletes them too.`);

  const mutation = new Mutation();
  deleteTree(mutation, schemas, schema, record);
  try {
    await mutation.run();
  } catch (error) {
    if (error instanceof ApiError && /foreign key/i.test(error.message))
      throw new ApiError(400, "Other records still refer to this one, so it can't be deleted.");
    throw error;
  }
  return { deleted: true };
}
