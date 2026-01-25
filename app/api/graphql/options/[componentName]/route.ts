import { NextRequest, NextResponse } from "next/server";
import { getHasuraAdminClient, HasuraAdminClient } from "@/lib/hasura/client";
import { SchemaManager } from "@/lib/schema/SchemaManager";

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ componentName: string }> }
) {
  try {
    const { searchParams } = new URL(request.url);
    const limit = parseInt(searchParams.get("limit") || "100");
    const labelField = searchParams.get("labelField") || "name";
    const valueField = searchParams.get("valueField") || "id";
    const orderBy = searchParams.get("orderBy") || labelField; // Default to labelField instead of "name"
    const direction = searchParams.get("direction") || "asc";
    const search = searchParams.get("search");
    const ids = searchParams.get("ids"); // Support batch fetching by IDs

    const resolvedParams = await params;
    const componentName = resolvedParams.componentName;

    const adminClient = getHasuraAdminClient();
    const schemaManager = new SchemaManager(adminClient);

    // Try to get the schema by component name first
    let schema = await schemaManager.getSchema(componentName);
    let hasuraTableName = componentName;

    if (schema) {
      // If we found a schema, use its Hasura table name
      hasuraTableName = schema.schema_definition?.table?.hasura_table_name ||
                       schema.schema_definition?.table?.name ||
                       componentName;
    } else {
      // If no schema found, the componentName might actually be a Hasura table name
      // Try to find a schema that has this as its hasura_table_name
      const allSchemas = await schemaManager.getAllSchemas();
      const matchingSchema = allSchemas.find(s =>
        s.schema_definition?.table?.hasura_table_name === componentName ||
        s.schema_definition?.table?.name === componentName
      );

      if (matchingSchema) {
        schema = matchingSchema;
        hasuraTableName = componentName; // Use the provided table name directly
      } else {
        throw new Error(`No schema found for component or table: ${componentName}`);
      }
    }

    let data = [];
    let queryExecuted = false;

    try {
      // Build where condition for search or batch IDs
      let whereCondition = "";
      const variables: any = {
        limit,
        orderBy: { [orderBy]: direction },
      };

      if (ids) {
        // Batch fetching by specific IDs
        const idList = ids.split(',').filter(id => id.trim() !== '');
        whereCondition = `where: $where, `;
        variables.where = {
          [valueField]: { _in: idList },
        };
      } else if (search) {
        // Add search condition
        whereCondition = `where: $where, `;
        variables.where = {
          [labelField]: { _ilike: `%${search}%` },
        };
      }

      const query = `
          query GetComponentOptions($limit: Int, $orderBy: ${hasuraTableName}_order_by!, ${
        (search || ids) ? "$where: " + hasuraTableName + "_bool_exp!" : ""
      }) {
            ${hasuraTableName}(${whereCondition}limit: $limit, order_by: [$orderBy]) {
              ${valueField}
              ${labelField}
            }
          }
        `;
      console.log("query", query);

      const result = await adminClient.request(query, variables);
      data = result[hasuraTableName] || [];

      queryExecuted = true;
    } catch (error) {
      console.error(`Query failed for ${componentName}:`, error);
    }

    if (!queryExecuted) {
      throw new Error(`No valid table found for component: ${componentName}`);
    }

    return NextResponse.json({
      data: data.map((item: { [key: string]: string }) => ({
        value: item[valueField],
        label: item[labelField],
      })),
      componentName,
      count: data.length,
    });
  } catch (error: any) {
    console.error("Options API Error:", error);
    return NextResponse.json(
      {
        error: "Failed to fetch options",
        message: error.message,
        stack: error.stack,
      },
      { status: 500 }
    );
  }
}
