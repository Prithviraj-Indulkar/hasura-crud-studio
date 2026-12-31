import { NextRequest } from "next/server";
import { respond } from "@/lib/api";
import { deleteMedia, updateMedia } from "@/lib/media";

type Context = { params: Promise<{ id: string }> };

/** Changes filename, alternative_text, caption or folder_id. */
export const PUT = (request: NextRequest, { params }: Context) =>
  respond(async () => updateMedia((await params).id, await request.json()));

export const DELETE = (_: NextRequest, { params }: Context) =>
  respond(async () => {
    await deleteMedia((await params).id);
    return { deleted: true };
  });
