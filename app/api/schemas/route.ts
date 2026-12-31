import { NextRequest } from "next/server";
import { respond } from "@/lib/api";
import { ApiError } from "@/lib/hasura";
import { getSchema, hideSchema, loadSchemas, saveSchema } from "@/lib/schemas";

/** All visible schemas, or one with ?name=. */
export const GET = (request: NextRequest) =>
  respond(async () => {
    const name = request.nextUrl.searchParams.get("name");
    const schemas = await loadSchemas();
    if (name) return getSchema(schemas, name);
    return Object.values(schemas).filter((s) => s.is_active !== false);
  });

/** Creates a schema, or replaces the one with the same name and version. */
export const POST = (request: NextRequest) =>
  respond(async () => saveSchema(await request.json()), 201);

export const DELETE = (request: NextRequest) =>
  respond(async () => {
    const name = request.nextUrl.searchParams.get("name");
    if (!name) throw new ApiError(400, "name is required");
    await hideSchema(name);
    return { deleted: true };
  });
