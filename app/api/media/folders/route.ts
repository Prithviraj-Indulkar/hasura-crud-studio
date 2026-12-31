import { NextRequest } from "next/server";
import { respond } from "@/lib/api";
import { createFolder, listFolders } from "@/lib/media";

export const dynamic = "force-dynamic";

export const GET = () => respond(listFolders);

export const POST = (request: NextRequest) =>
  respond(async () => {
    const { name, parentFolderId } = await request.json();
    return createFolder(name, parentFolderId);
  }, 201);
