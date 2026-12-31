// A small shop that uses every kind of field and relationship. The Schemas page
// offers it while there are no schemas yet.
import { ApiError, sql } from "./hasura";
import { saveRecord } from "./records";
import { loadSchemas, saveSchema } from "./schemas";
import type { Field, Schema } from "./types";

const id: Field = { name: "id", type: "text", primary_key: true, auto_generate: true };
const createdAt: Field = { name: "created_at", type: "timestamp", auto_generate: true };
const parentProduct: Field = {
  name: "product_id",
  type: "text",
  required: true,
  foreign_key: { hasura_table: "example_products", column: "id", on_delete: "CASCADE" },
  auto_populate: { source: "parent_context" },
  ui_config: { hidden: true },
};

const schemas: Schema[] = [
  {
    name: "categories",
    type: "component",
    description: "Groups of products",
    schema_definition: {
      table: { name: "example_categories", display_field: "name" },
      fields: [
        id,
        { name: "name", type: "text", required: true, unique: true, validation: { max_length: 80 } },
        { name: "description", type: "text", ui_config: { widget: "textarea" } },
        createdAt,
      ],
    },
  },
  {
    name: "tags",
    type: "component",
    description: "Labels for products",
    schema_definition: {
      table: { name: "example_tags", display_field: "name" },
      fields: [id, { name: "name", type: "text", required: true, unique: true }],
    },
  },
  {
    name: "products",
    type: "page",
    description: "Products with images, features, SEO details and tags",
    schema_definition: {
      table: {
        name: "example_products",
        display_field: "name",
        preview_url: { base_url: "https://example.com", template: "/products/{slug}" },
      },
      fields: [
        id,
        { name: "name", type: "text", required: true, validation: { min_length: 2, max_length: 120 } },
        {
          name: "slug",
          type: "text",
          required: true,
          unique: true,
          validation: {
            pattern: "^[a-z0-9-]+$",
            custom_message: "Slug can use lowercase letters, digits and hyphens",
          },
          ui_config: { help_text: "The last part of the product's address" },
        },
        {
          name: "category_id",
          type: "text",
          required: true,
          foreign_key: { hasura_table: "example_categories", column: "id" },
          ui_config: { label: "Category", widget: "relationship_select" },
        },
        {
          name: "status",
          type: "enum",
          required: true,
          default: "draft",
          ui_config: {
            options: [
              { label: "Draft", value: "draft" },
              { label: "Published", value: "published" },
            ],
          },
        },
        {
          name: "published_at",
          type: "timestamp",
          ui_config: { conditional_display: { field: "status", value: "published" } },
        },
        { name: "price", type: "decimal", precision: 2, required: true, validation: { min: 0 }, ui_config: { widget: "currency_input" } },
        { name: "stock", type: "integer", default: 0, validation: { min: 0 } },
        { name: "featured", type: "boolean", default: false },
        { name: "description", type: "text", ui_config: { widget: "rich_text", grid_cols: 2 } },
        { name: "highlights", type: "text[]", validation: { max_items: 5 }, ui_config: { grid_cols: 2 } },
        { name: "image", type: "image", validation: { file_types: ["image/*"] } },
        { name: "specs", type: "jsonb", ui_config: { help_text: "Any JSON" } },
        createdAt,
      ],
    },
    relationships: [
      { name: "category", type: "many-to-one", source_field: "category_id", target_component: "categories", target_field: "id" },
      {
        name: "features",
        type: "one-to-many",
        source_field: "id",
        target_component: "product_features",
        target_field: "product_id",
        config: { sort_field: "position" },
      },
      { name: "seo", type: "one-to-one", source_field: "id", target_component: "product_seo", target_field: "product_id" },
      {
        name: "tags",
        type: "many-to-many",
        source_field: "id",
        target_component: "tags",
        target_field: "id",
        junction: { table: "example_product_tags", source_field: "product_id", target_field: "tag_id" },
      },
    ],
    ui_schema: {
      list_view: {
        columns: ["name", "category", "status", "price", "stock", "featured", "created_at"],
        sortable_columns: ["name", "status", "price", "stock", "created_at"],
        searchable_columns: ["name", "slug"],
      },
      form_layout: {
        sections: [
          { title: "Basics", fields: ["name", "slug", "category_id", "status", "published_at"], columns: 2 },
          { title: "Price and stock", fields: ["price", "stock", "featured"], columns: 3 },
          { title: "Content", fields: ["description", "highlights", "image", "specs"], columns: 2 },
        ],
        tabs: [
          { name: "product", title: "Product", sections: ["Basics", "Price and stock"] },
          { name: "content", title: "Content", sections: ["Content"] },
          { name: "related", title: "Related", relationships: ["features", "seo", "tags"] },
        ],
      },
    },
  },
  {
    name: "product_features",
    type: "component",
    description: "Edited inside a product",
    is_active: false,
    schema_definition: {
      table: { name: "example_product_features", display_field: "title" },
      fields: [
        id,
        parentProduct,
        { name: "title", type: "text", required: true },
        { name: "detail", type: "text", ui_config: { widget: "textarea" } },
        { name: "position", type: "integer", default: 0, ui_config: { hidden: true } },
      ],
    },
  },
  {
    name: "product_seo",
    type: "component",
    description: "Edited inside a product",
    is_active: false,
    schema_definition: {
      table: { name: "example_product_seo", display_field: "meta_title" },
      fields: [
        id,
        { ...parentProduct, unique: true },
        { name: "meta_title", type: "text", required: true, validation: { max_length: 60 } },
        { name: "canonical_url", type: "text", validation: { url: true } },
      ],
    },
  },
];

/** Creates the example's schemas, tables and a few records. */
export async function loadExample() {
  const tables = await sql(
    "SELECT 1 FROM information_schema.tables WHERE table_schema = 'public' AND table_name LIKE 'example\\_%'",
    true
  );
  const existing = await loadSchemas();
  if (tables.length || schemas.some((s) => existing[s.name]))
    throw new ApiError(409, "The example, or a schema or table with the same name, already exists.");

  for (const schema of schemas) await saveSchema(schema);
  const saved = await loadSchemas();
  const add = async (name: string, data: object): Promise<string> =>
    (await saveRecord(saved, saved[name], data)).id;

  const office = await add("categories", { name: "Office", description: "For your desk" });
  const outdoor = await add("categories", { name: "Outdoor", description: "For your trips" });
  const bestseller = await add("tags", { name: "Bestseller" });
  const recycled = await add("tags", { name: "Recycled" });
  await add("products", {
    name: "Desk lamp",
    slug: "desk-lamp",
    category_id: office,
    status: "published",
    published_at: new Date().toISOString(),
    price: 39.5,
    stock: 120,
    featured: true,
    description: "<p>A <strong>warm</strong> light for long evenings.</p>",
    highlights: ["Dimmable", "USB-C powered"],
    specs: { watts: 7 },
    features: [{ title: "Three brightness levels" }, { title: "Folds flat" }],
    seo: { meta_title: "Desk lamp" },
    tags: [bestseller],
  });
  await add("products", {
    name: "Water bottle",
    slug: "water-bottle",
    category_id: outdoor,
    price: 18,
    stock: 340,
    tags: [bestseller, recycled],
  });
  return { loaded: schemas.map((s) => s.name) };
}
