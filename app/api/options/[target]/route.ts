import { NextRequest } from "next/server";
import { respond } from "@/lib/api";
import { listOptions } from "@/lib/records";
import { loadSchemas } from "@/lib/schemas";

type Context = { params: Promise<{ target: string }> };

/** Dropdown options: ?search= or ?ids=a,b, and optionally &labelField= */
export const GET = (request: NextRequest, { params }: Context) =>
  respond(async () =>
    listOptions(await loadSchemas(), (await params).target, request.nextUrl.searchParams)
  );
