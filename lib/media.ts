import { ApiError, graphql } from "./hasura";
import { ensureCoreTables } from "./database";
import { newId } from "./schemas";
import { storeFile } from "./storage";
import type { DataRecord, MediaFolder, MediaItem } from "./types";

const COLUMNS = `id filename original_filename mime_type file_extension size s3_url
  alternative_text caption folder_id created_at`;
const SORTABLE = ["created_at", "filename", "size"];

export async function listMedia(params: URLSearchParams) {
  await ensureCoreTables();
  const page = Math.max(1, Number(params.get("page")) || 1);
  const limit = Math.min(100, Math.max(1, Number(params.get("limit")) || 20));
  const search = params.get("search")?.trim();
  const folder = params.get("folderId");
  const types = params.get("mimeType")?.split(",").filter(Boolean) ?? [];
  const sortBy = params.get("sortBy") ?? "";

  const where: DataRecord = { deleted_at: { _is_null: true } };
  if (folder) where.folder_id = { _eq: folder };
  if (search) where.filename = { _ilike: `%${search.replace(/[\\%_]/g, "\\$&")}%` };
  // "image/*" means every image type.
  if (types.length && !types.includes("*/*"))
    where._or = types.map((type) => ({ mime_type: { _like: type.replace("*", "%") } }));

  const { items, total } = await graphql(
    `query ($where: cms_config_media_bool_exp!, $order: [cms_config_media_order_by!], $limit: Int, $offset: Int) {
      items: cms_config_media(where: $where, order_by: $order, limit: $limit, offset: $offset) { ${COLUMNS} }
      total: cms_config_media_aggregate(where: $where) { aggregate { count } }
    }`,
    {
      where,
      order: [
        {
          [SORTABLE.includes(sortBy) ? sortBy : "created_at"]:
            params.get("sortOrder") === "asc" ? "asc" : "desc",
        },
        { id: "asc" },
      ],
      limit,
      offset: (page - 1) * limit,
    }
  );
  const count = total.aggregate.count;
  return { items, total: count, page, totalPages: Math.ceil(count / limit) };
}

export async function uploadMedia(form: FormData): Promise<MediaItem[]> {
  await ensureCoreTables();
  const files = form.getAll("files").filter((f): f is File => f instanceof File);
  if (files.length === 0) throw new ApiError(400, "No files were sent");
  const maxSize = Number(process.env.MAX_UPLOAD_MB || 50);
  for (const file of files) {
    if (file.size > maxSize * 1024 * 1024)
      throw new ApiError(400, `${file.name} is larger than ${maxSize} MB`);
  }

  const objects = [];
  for (const file of files) {
    const id = newId();
    const safeName = file.name.replace(/[^a-zA-Z0-9.-]/g, "_").slice(-100);
    objects.push({
      id,
      filename: file.name.slice(-255),
      original_filename: file.name.slice(-255),
      mime_type: file.type || "application/octet-stream",
      file_extension: (/\.([^.]+)$/.exec(file.name)?.[1] ?? "").slice(0, 10).toLowerCase(),
      size: file.size,
      s3_url: await storeFile(`${id}-${safeName}`, file),
      folder_id: form.get("folderId") || null,
    });
  }
  const { inserted } = await graphql(
    `mutation ($objects: [cms_config_media_insert_input!]!) {
      inserted: insert_cms_config_media(objects: $objects) { returning { ${COLUMNS} } }
    }`,
    { objects }
  );
  return inserted.returning;
}

async function setMedia(id: string, set: DataRecord): Promise<MediaItem> {
  await ensureCoreTables();
  const { item } = await graphql(
    `mutation ($id: String!, $set: cms_config_media_set_input!) {
      item: update_cms_config_media_by_pk(pk_columns: {id: $id}, _set: $set) { ${COLUMNS} }
    }`,
    { id, set }
  );
  if (!item) throw new ApiError(404, "File not found");
  return item;
}

export function updateMedia(id: string, input: DataRecord) {
  const { filename, alternative_text, caption, folder_id } = input;
  if (filename !== undefined && !String(filename).trim())
    throw new ApiError(400, "The file name can't be empty");
  return setMedia(id, {
    filename,
    alternative_text,
    caption,
    folder_id,
    updated_at: new Date().toISOString(),
  });
}

/** Hides a file from the library. The file stays, since records may link to it. */
export const deleteMedia = (id: string) => setMedia(id, { deleted_at: new Date().toISOString() });

export async function listFolders(): Promise<MediaFolder[]> {
  await ensureCoreTables();
  const { folders, media } = await graphql(`query {
    folders: cms_config_media_folders(order_by: {path: asc}) { id name parent_folder_id path }
    media: cms_config_media(where: {deleted_at: {_is_null: true}, folder_id: {_is_null: false}}) { folder_id }
  }`);
  const counts: Record<string, number> = {};
  for (const { folder_id } of media) counts[folder_id] = (counts[folder_id] ?? 0) + 1;
  return folders.map((f: MediaFolder) => ({ ...f, asset_count: counts[f.id] ?? 0 }));
}

export async function createFolder(name: string, parentId?: string | null) {
  if (!name?.trim()) throw new ApiError(400, "Folder name is required");
  const folders = await listFolders();
  const parent = folders.find((f) => f.id === parentId);
  if (parentId && !parent) throw new ApiError(400, "The parent folder doesn't exist");
  const path = `${parent?.path ?? ""}/${name.trim()}`;
  if (folders.some((f) => f.path === path)) throw new ApiError(400, `${path} already exists`);
  const { folder } = await graphql(
    `mutation ($object: cms_config_media_folders_insert_input!) {
      folder: insert_cms_config_media_folders_one(object: $object) { id name parent_folder_id path }
    }`,
    { object: { id: newId(), name: name.trim(), parent_folder_id: parentId || null, path } }
  );
  return folder;
}
