import { NextRequest } from "next/server";
import { respond } from "@/lib/api";
import { getRecord } from "@/lib/records";
import { emptyRecord } from "@/lib/schema";
import { getSchema, loadSchemas } from "@/lib/schemas";

type Context = { params: Promise<{ schemaName: string }> };

/** Everything a form needs: the schema, the schemas it refers to, and the data. */
export const GET = (request: NextRequest, { params }: Context) =>
  respond(async () => {
    const { schemaName } = await params;
    const entityId = request.nextUrl.searchParams.get("entityId");
    const parentId = request.nextUrl.searchParams.get("parentId") ?? undefined;
    const schemas = await loadSchemas();
    const schema = getSchema(schemas, schemaName);
    const data = entityId
      ? await getRecord(schemas, schema, entityId)
      : emptyRecord(schema, parentId);
    return { schema, schemas, data };
  });
