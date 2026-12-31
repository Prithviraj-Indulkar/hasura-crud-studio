import { NextRequest } from "next/server";
import { respond } from "@/lib/api";
import { assertAllowed, deleteRecord, getRecord, saveRecord } from "@/lib/records";
import { getSchema, loadSchemas } from "@/lib/schemas";

type Context = { params: Promise<{ schemaName: string; recordId: string }> };

export const GET = (_: NextRequest, { params }: Context) =>
  respond(async () => {
    const { schemaName, recordId } = await params;
    const schemas = await loadSchemas();
    const schema = getSchema(schemas, schemaName);
    assertAllowed(schema, "read");
    return getRecord(schemas, schema, recordId);
  });

/** Changes the fields that are sent. A list of children replaces the current one. */
export const PUT = (request: NextRequest, { params }: Context) =>
  respond(async () => {
    const { schemaName, recordId } = await params;
    const schemas = await loadSchemas();
    return saveRecord(schemas, getSchema(schemas, schemaName), await request.json(), recordId);
  });

/** ?cascade=true also deletes the record's children. */
export const DELETE = (request: NextRequest, { params }: Context) =>
  respond(async () => {
    const { schemaName, recordId } = await params;
    const schemas = await loadSchemas();
    const cascade = request.nextUrl.searchParams.get("cascade") === "true";
    return deleteRecord(schemas, getSchema(schemas, schemaName), recordId, cascade);
  });
