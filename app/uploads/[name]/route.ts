import { readLocalFile } from "@/lib/storage";

// Types a browser can show without running scripts. Everything else downloads.
const INLINE: Record<string, string> = {
  avif: "image/avif",
  gif: "image/gif",
  jpeg: "image/jpeg",
  jpg: "image/jpeg",
  png: "image/png",
  webp: "image/webp",
  svg: "image/svg+xml",
  mp3: "audio/mpeg",
  wav: "audio/wav",
  mp4: "video/mp4",
  webm: "video/webm",
  pdf: "application/pdf",
};

/** Serves files from the upload folder. Public, so that websites can use them. */
export async function GET(_: Request, { params }: { params: Promise<{ name: string }> }) {
  const { name } = await params;
  const file = await readLocalFile(name);
  if (!file) return new Response("Not found", { status: 404 });
  const type = INLINE[name.split(".").pop()!.toLowerCase()];
  return new Response(new Uint8Array(file), {
    headers: {
      "Content-Type": type ?? "application/octet-stream",
      "Content-Disposition": type ? "inline" : "attachment",
      "Cache-Control": "public, max-age=31536000, immutable",
      "X-Content-Type-Options": "nosniff",
      // An SVG can hold scripts; this keeps them from running.
      ...(type !== "application/pdf" && { "Content-Security-Policy": "sandbox; default-src 'none'; style-src 'unsafe-inline'" }),
    },
  });
}
