import { NextRequest } from "next/server";
import { respond } from "@/lib/api";
import { assertAllowed, listRecords, saveRecord } from "@/lib/records";
import { getSchema, loadSchemas } from "@/lib/schemas";

type Context = { params: Promise<{ schemaName: string }> };

/** ?page= &pageSize= &search= &sort= &direction= */
export const GET = (request: NextRequest, { params }: Context) =>
  respond(async () => {
    const schemas = await loadSchemas();
    const schema = getSchema(schemas, (await params).schemaName);
    assertAllowed(schema, "read");
    return listRecords(schemas, schema, request.nextUrl.searchParams);
  });

/** Creates a record, together with any related records inside it. */
export const POST = (request: NextRequest, { params }: Context) =>
  respond(async () => {
    const schemas = await loadSchemas();
    const schema = getSchema(schemas, (await params).schemaName);
    return saveRecord(schemas, schema, await request.json());
  }, 201);
