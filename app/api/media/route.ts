import { NextRequest } from "next/server";
import { respond } from "@/lib/api";
import { listMedia, uploadMedia } from "@/lib/media";

/** ?page= &limit= &folderId= &search= &mimeType=image/*,application/pdf &sortBy= &sortOrder= */
export const GET = (request: NextRequest) =>
  respond(() => listMedia(request.nextUrl.searchParams));

/** Multipart form with one or more "files" and an optional "folderId". */
export const POST = (request: NextRequest) =>
  respond(async () => uploadMedia(await request.formData()), 201);
