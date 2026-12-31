// Keeps uploaded files on disk, or in S3 (or any service that speaks S3) when
// S3_BUCKET is set.
import { mkdir, readFile, writeFile } from "fs/promises";
import path from "path";
import { ApiError } from "./hasura";

const uploadDir = () => path.resolve(process.env.UPLOAD_DIR || "./uploads");

/** Stores a file and returns the URL that serves it. */
export async function storeFile(name: string, file: File): Promise<string> {
  const body = Buffer.from(await file.arrayBuffer());
  const bucket = process.env.S3_BUCKET;

  if (!bucket) {
    try {
      await mkdir(uploadDir(), { recursive: true });
      await writeFile(path.join(uploadDir(), name), body);
    } catch (error) {
      console.error(error);
      throw new ApiError(500, "Can't write to the upload folder. On a serverless host, set S3_BUCKET.");
    }
    return `/uploads/${name}`;
  }

  const { S3Client, PutObjectCommand } = await import("@aws-sdk/client-s3");
  const region = process.env.AWS_REGION || "us-east-1";
  const endpoint = process.env.S3_ENDPOINT;
  const client = new S3Client({ region, ...(endpoint && { endpoint, forcePathStyle: true }) });
  const key = `media/${name}`;
  try {
    await client.send(
      new PutObjectCommand({ Bucket: bucket, Key: key, Body: body, ContentType: file.type })
    );
  } catch (error) {
    console.error(error);
    throw new ApiError(502, "S3 refused the upload. Check the S3 and AWS settings.");
  }
  const cdn = process.env.S3_CDN_URL?.replace(/\/$/, "");
  if (cdn) return `${cdn}${process.env.S3_CDN_ROOT_PATH ?? ""}/${key}`;
  if (endpoint) return `${endpoint.replace(/\/$/, "")}/${bucket}/${key}`;
  return `https://${bucket}.s3.${region}.amazonaws.com/${key}`;
}

export async function readLocalFile(name: string): Promise<Buffer | null> {
  // basename keeps "../" from reaching outside the folder.
  return readFile(path.join(uploadDir(), path.basename(name))).catch(() => null);
}
