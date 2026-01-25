import { NextRequest, NextResponse } from "next/server";
import { getHasuraAdminClient } from "@/lib/hasura/client";
import { SchemaManager } from "@/lib/schema/SchemaManager";
import { CacheManager } from "@/lib/schema/CacheManager";
import { gql } from "@apollo/client";
import { IdGeneratorService } from "@/lib/services/IdGeneratorService";
import { Field, Relationship, UISchema, Schema } from "@/lib/schema/types";

const cacheManager = new CacheManager(
  process.env.REDIS_URL,
  process.env.CACHE === "true"
);


/**
 * Processes nested relationships in an item to format them correctly for Hasura inserts
 */
async function processNestedRelationshipsForInsert(
  item: any, 
  schema: Schema, 
  schemaManager: any
): Promise<any> {
  const processedItem = { ...item };

  // Check if this schema has relationships defined
  if (schema.relationships && schema.relationships.length > 0) {
    for (const relationship of schema.relationships) {
      const relationshipData = processedItem[relationship.name];

      if (relationshipData && Array.isArray(relationshipData)) {
        // Format array relationships for Hasura nested insert
        processedItem[relationship.name] = {
          data: await Promise.all(relationshipData.map(async (relItem) => {
            const cleanItem = { ...relItem };

            // Generate new ID for items with empty IDs
            if (cleanItem.id === "" || cleanItem.id === null || cleanItem.id === undefined) {
              cleanItem.id = await IdGeneratorService.generateId();
              console.log(`Generated new ID for nested item: ${cleanItem.id}`);
            }

            // Remove foreign key fields for nested inserts
            // Hasura automatically sets these during nested inserts
            // The foreign key field is the one that references the parent (target_field in relationship)
            if (relationship.target_field && cleanItem[relationship.target_field]) {
              delete cleanItem[relationship.target_field];
            }

            // Recursively process nested relationships
            try {
              const childSchema = await schemaManager.getSchema(relationship.target_component);
              if (childSchema) {
                const processedNestedItem = await processNestedRelationshipsForInsert(cleanItem, childSchema, schemaManager);
                return processedNestedItem;
              }
            } catch (error) {
              console.warn(`Could not fetch child schema ${relationship.target_component}:`, error);
            }

            return cleanItem;
          }))
        };
      } else if (relationshipData && typeof relationshipData === 'object' && relationshipData !== null) {
        // Handle single object relationships if needed
        const cleanItem = { ...relationshipData };
        if (cleanItem.id === "" || cleanItem.id === null || cleanItem.id === undefined) {
          delete cleanItem.id;
        }
        
        // Recursively process nested relationships for single objects too
        try {
          const childSchema = await schemaManager.getSchema(relationship.target_component);
          if (childSchema) {
            processedItem[relationship.name] = await processNestedRelationshipsForInsert(cleanItem, childSchema, schemaManager);
          } else {
            processedItem[relationship.name] = cleanItem;
          }
        } catch (error) {
          console.warn(`Could not fetch child schema ${relationship.target_component}:`, error);
          processedItem[relationship.name] = cleanItem;
        }
      }
    }
  }

  return processedItem;
}

// Helper function to build GraphQL query for listing data
async function buildListQuery(
  tableName: string,
  primaryKey: string,
  fields: Field[],
  relationships: Relationship[] = [],
  ui_schema: UISchema
): Promise<string> {
  let getQuery = "";

  for (const column of ui_schema?.list_view?.columns || []) {
    if (fields.find((field) => field.name === column)) {
      getQuery += `${column}\n        `;
    }
    const relationship = relationships.find((rel) => rel.name === column);
    if (relationship) {
      const relationshipField = fields.find(
        (field) => field.name === relationship.source_field
      );
      getQuery += `${relationship.graphql_field} {\n`;
      getQuery += `  ${relationshipField?.ui_config?.display_field}\n`;
      getQuery += `}\n        `;
    }
  }
  if (!ui_schema?.list_view?.columns?.includes(primaryKey)) {
    getQuery += `${primaryKey}\n        `;
  }
  const query = `
    query List${tableName}($limit: Int, $offset: Int, $where: ${tableName}_bool_exp, $order_by: [${tableName}_order_by!]) {
      ${tableName}(limit: $limit, offset: $offset, where: $where, order_by: $order_by) {
        ${getQuery}}
      ${tableName}_aggregate(where: $where) {
        aggregate {
          count
        }
      }
    }
  `;
  return query;
}

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ schemaName: string }> }
) {
  try {
    const { searchParams } = new URL(request.url);
    const page = parseInt(searchParams.get("page") || "1");
    const pageSize = parseInt(searchParams.get("pageSize") || "10");
    const search = searchParams.get("search");
    const resolvedParams = await params;
    const schemaName = resolvedParams.schemaName;

    const hasuraClient = getHasuraAdminClient();
    const schemaManager = new SchemaManager(hasuraClient, cacheManager);

    // Get schema definition
    const schema = await schemaManager.getSchema(schemaName);
    if (!schema) {
      return NextResponse.json({ error: "Schema not found" }, { status: 404 });
    }

    const tableName = schema.schema_definition.table?.hasura_table_name || schema.schema_definition.table?.name;
    const fields = schema.schema_definition.fields;
    const relationships = schema.relationships || [];
    const ui_schema = schema.ui_schema;

    // Build query variables
    const limit = pageSize;
    const offset = (page - 1) * pageSize;
    let where: any = {};

    // Add search functionality
    if (search) {
      const searchableFields = fields.filter(
        (field) =>
          field.type === "text" &&
          (schema.ui_schema?.list_view?.searchable_columns?.includes(
            field.name
          ) ||
            ["name", "title", "description"].includes(field.name))
      );

      if (searchableFields.length > 0) {
        where._or = searchableFields.map((field) => ({
          [field.name]: { _ilike: `%${search}%` },
        }));
      }
    }

    // Default ordering
    let order_by: { [key: string]: string }[] = [{ created_at: "desc" }];
    if (schema.ui_schema?.list_view?.default_sort) {
      order_by = [
        {
          [schema.ui_schema.list_view.default_sort.field]:
            schema.ui_schema.list_view.default_sort.direction,
        },
      ];
    }

    try {
      //console.log("fields in get api", fields);
      // Build and execute the query
      const query = await buildListQuery(
        tableName || "",
        schema.schema_definition.table?.primary_key || "id",
        fields,
        relationships,
        ui_schema || {}
      );

      const response = await hasuraClient.query({
        query: gql(query),
        variables: { limit, offset, where, order_by },
      });

      const data = response[tableName!] || [];
      const total = response[`${tableName!}_aggregate`]?.aggregate?.count || 0;

      return NextResponse.json({
        data,
        total,
        page,
        pageSize,
        totalPages: Math.ceil(total / pageSize),
      });
    } catch (queryError: any) {
      console.error("GraphQL query error:", queryError);

      // If the table doesn't exist, return empty data
      if (
        queryError.message.includes("table") ||
        queryError.message.includes("relation")
      ) {
        return NextResponse.json({
          data: [],
          total: 0,
          page,
          pageSize,
          totalPages: 0,
        });
      }

      throw queryError;
    }
  } catch (error: any) {
    console.error("Data API error:", error);
    return NextResponse.json(
      { error: "Internal server error", message: error.message },
      { status: 500 }
    );
  }
}

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ schemaName: string }> }
) {
  try {
    const requestBody = await request.json();
    
    if (!requestBody) {
      return NextResponse.json(
        { error: "Invalid request body", details: "Request body is empty" },
        { status: 400 }
      );
    }
    
    // Handle both direct data and wrapped data formats
    const data = requestBody.data || requestBody;
    
    const resolvedParams = await params;
    const schemaName = resolvedParams.schemaName;

    const hasuraClient = getHasuraAdminClient();
    const schemaManager = new SchemaManager(hasuraClient, cacheManager);

    // Get schema definition
    const schema = await schemaManager.getSchema(schemaName);
    if (!schema) {
      return NextResponse.json({ error: "Schema not found" }, { status: 404 });
    }

    const tableName = schema.schema_definition.table?.hasura_table_name || schema.schema_definition.table?.name;

    // Build insert mutation
    const mutation = gql`
      mutation Insert${tableName}($object: ${tableName}_insert_input!) {
        insert_${tableName}_one(object: $object) {
          id
        }
      }
    `;

    if (!data?.id) {
      const id = await IdGeneratorService.generateId();
      data.id = id;
    }

    // Process nested relationships for Hasura insert format
    const processedData = await processNestedRelationshipsForInsert(data, schema, schemaManager);

    try {
      const response = await hasuraClient.mutate({
        mutation,
        variables: { object: processedData },
      });

      return NextResponse.json(response[`insert_${tableName}_one`], {
        status: 201,
      });
    } catch (mutationError: any) {
      console.error("GraphQL mutation error:", mutationError);

      if (
        mutationError.message.includes("table") ||
        mutationError.message.includes("relation")
      ) {
        return NextResponse.json(
          {
            error: "Table not found. Please ensure the database table exists.",
          },
          { status: 400 }
        );
      }

      return NextResponse.json(
        { error: "Failed to create record", details: mutationError.message },
        { status: 400 }
      );
    }
  } catch (error: any) {
    console.error("Data API error:", error);
    return NextResponse.json(
      { error: "Internal server error", message: error.message },
      { status: 500 }
    );
  }
}
