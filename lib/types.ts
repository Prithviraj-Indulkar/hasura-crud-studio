export type Schema = {
  id?: string;
  /** Used in URLs and to refer to this schema from other schemas. */
  name: string;
  /** "page" and "component" behave the same; the type is a label for grouping. */
  type: "component" | "page";
  version?: string;
  description?: string;
  schema_definition: SchemaDefinition;
  relationships?: Relationship[];
  ui_schema?: UISchema;
  updated_at?: string;
  /** false hides the schema from the list; other schemas can still refer to it. */
  is_active?: boolean;
};

/** Schemas by name. */
export type SchemaMap = Record<string, Schema>;

export type SchemaDefinition = {
  table: TableDefinition;
  fields: Field[];
  /** Set one to false to turn that operation off. */
  operations?: Partial<Record<"create" | "read" | "update" | "delete", boolean>>;
};

export type TableDefinition = {
  name: string;
  /** Postgres schema, "public" by default. */
  schema?: string;
  primary_key?: string;
  /** Field that names a record in lists and dropdowns. */
  display_field?: string;
  /** Hasura root field, if it isn't the default for the table. */
  hasura_table_name?: string;
  preview_url?: PreviewUrlConfig;
};

export type PreviewUrlConfig = {
  /** For example "/products/{slug}". */
  template: string;
  base_url?: string;
  label?: string;
};

export type FieldType =
  | "uuid"
  | "text"
  | "text[]"
  | "integer"
  | "decimal"
  | "boolean"
  | "timestamp"
  | "date"
  | "time"
  | "json"
  | "jsonb"
  | "enum"
  | "file"
  | "image"
  | "document";

export type Field = {
  name: string;
  type: FieldType;
  required?: boolean;
  primary_key?: boolean;
  /** The app or the database fills this in; it isn't shown in forms. */
  auto_generate?: boolean;
  unique?: boolean;
  default?: unknown;
  precision?: number;
  foreign_key?: ForeignKey;
  validation?: ValidationRules;
  ui_config?: FieldUIConfig;
  /** parent_context: the id of the parent record. timestamp: the time of each save. */
  auto_populate?: { source: "parent_context" | "timestamp"; field?: string };
  /** Can be set on create, not changed afterwards. */
  readonly?: boolean;
};

export type ForeignKey = {
  hasura_table: string;
  column: string;
  on_delete?: "CASCADE" | "SET NULL" | "RESTRICT" | "NO ACTION";
};

export type ValidationRules = {
  min_length?: number;
  max_length?: number;
  pattern?: string;
  custom_message?: string;
  min?: number;
  max?: number;
  max_items?: number;
  email?: boolean;
  url?: boolean;
  /** MIME types for file fields, for example ["image/*"]. */
  file_types?: string[];
  /** Maximum size in bytes for file fields. */
  file_size?: number;
};

export type Option = { label: string; value: string };

export type FieldUIConfig = {
  widget?: string;
  label?: string;
  placeholder?: string;
  help_text?: string;
  hidden?: boolean;
  readonly?: boolean;
  options?: Option[];
  conditional_display?: { field: string; value: unknown };
  display_field?: string;
  grid_cols?: number;
};

export type Relationship = {
  name: string;
  type: "one-to-one" | "one-to-many" | "many-to-one" | "many-to-many";
  /** many-to-one: the foreign key here. Otherwise: the key that children point to. */
  source_field: string;
  target_component: string;
  /** many-to-one: the target's key. one-to-*: the foreign key in the target. */
  target_field: string;
  /** Name of the relationship in Hasura; the relationship's name by default. */
  graphql_field?: string;
  /** many-to-many only: the table that links the two sides. */
  junction?: { table: string; source_field: string; target_field: string };
  /** false: refuse to delete a record that still has these children. */
  cascade_delete?: boolean;
  read_only?: boolean;
  config?: {
    allow_create?: boolean;
    allow_edit?: boolean;
    allow_delete?: boolean;
    /** Integer field in the target that stores the order. */
    sort_field?: string;
    max_items?: number;
    display_field?: string;
  };
};

export type UISchema = {
  list_view?: {
    columns?: string[];
    sortable_columns?: string[];
    searchable_columns?: string[];
    default_sort?: { field: string; direction: "asc" | "desc" };
  };
  form_layout?: { sections?: FormSection[]; tabs?: FormTab[] };
};

export type FormSection = { title: string; fields: string[]; columns?: number };

export type FormTab = {
  name: string;
  title: string;
  /** Titles of the sections in this tab. */
  sections?: string[];
  relationships?: string[];
};

/** A record as the API sends it: columns, plus one key per relationship. */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export type DataRecord = Record<string, any>;

export type MediaItem = {
  id: string;
  filename: string;
  original_filename: string;
  mime_type: string;
  file_extension: string;
  size: number;
  s3_url: string;
  alternative_text?: string;
  caption?: string;
  folder_id?: string | null;
  created_at: string;
};

export type MediaFolder = {
  id: string;
  name: string;
  parent_folder_id?: string | null;
  path: string;
  asset_count: number;
};
