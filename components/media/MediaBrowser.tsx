"use client";

import { useCallback, useEffect, useState } from "react";
import { useDropzone } from "react-dropzone";
import { File as FileIcon, Folder, FolderPlus, Grid3X3, Image as ImageIcon, List, Trash2, Upload } from "lucide-react";
import { toast } from "sonner";
import { useConfirm } from "@/components/Confirm";
import { EmptyState } from "@/components/PageParts";
import { ErrorMessage, Loading } from "@/components/PageState";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { NativeSelect } from "@/components/ui/native-select";
import { api, messageOf, showError } from "@/lib/client";
import type { MediaFolder, MediaItem } from "@/lib/types";
import { cn } from "@/lib/utils";
import { MediaDetails } from "./MediaDetails";

const TYPES = [
  { label: "All types", value: "" },
  { label: "Images", value: "image/*" },
  { label: "Videos", value: "video/*" },
  { label: "Audio", value: "audio/*" },
  { label: "PDFs", value: "application/pdf" },
];
const SORTS = [
  { label: "Newest first", value: "created_at-desc" },
  { label: "Name A–Z", value: "filename-asc" },
  { label: "Name Z–A", value: "filename-desc" },
  { label: "Largest first", value: "size-desc" },
  { label: "Smallest first", value: "size-asc" },
];

export function formatSize(bytes: number) {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 ** 2) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / 1024 ** 2).toFixed(1)} MB`;
}

type Props = {
  /** Called when a file is clicked. Without it, a click opens the file's details. */
  onPick?: (item: MediaItem) => void;
  /** MIME types to allow, such as ["image/*"]. */
  accept?: string[];
  maxFileSize?: number;
};

export function MediaBrowser({ onPick, accept, maxFileSize }: Props) {
  const [items, setItems] = useState<MediaItem[] | null>(null);
  const [folders, setFolders] = useState<MediaFolder[]>([]);
  const [error, setError] = useState("");
  const [folderId, setFolderId] = useState("");
  const [search, setSearch] = useState("");
  const [query, setQuery] = useState("");
  const [type, setType] = useState("");
  const [sort, setSort] = useState(SORTS[0].value);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [asList, setAsList] = useState(false);
  const [selected, setSelected] = useState<string[]>([]);
  const [details, setDetails] = useState<MediaItem | null>(null);
  const [uploading, setUploading] = useState(false);
  /** Name typed for a new folder; null while its dialog is closed. */
  const [folderName, setFolderName] = useState<string | null>(null);
  const confirm = useConfirm();
  const [version, setVersion] = useState(0);
  const reload = () => setVersion((v) => v + 1);
  const mimeType = type || accept?.join(",") || "";

  useEffect(() => {
    const timer = setTimeout(() => {
      setQuery(search);
      setPage(1);
    }, 300);
    return () => clearTimeout(timer);
  }, [search]);

  useEffect(() => {
    let active = true;
    const [sortBy, sortOrder] = sort.split("-");
    const params = new URLSearchParams({
      page: String(page), folderId, search: query, mimeType, sortBy, sortOrder,
    });
    Promise.all([
      api<{ items: MediaItem[]; totalPages: number }>(`/api/media?${params}`),
      api<MediaFolder[]>("/api/media/folders"),
    ])
      .then(([media, allFolders]) => {
        if (!active) return;
        setItems(media.items);
        setTotalPages(media.totalPages);
        setFolders(allFolders);
        setSelected([]);
        setError("");
      })
      .catch((e) => active && setError(messageOf(e)));
    return () => {
      active = false;
    };
  }, [page, folderId, query, mimeType, sort, version]);

  const upload = useCallback(
    async (files: File[]) => {
      if (files.length === 0) return;
      setUploading(true);
      try {
        const form = new FormData();
        files.forEach((file) => form.append("files", file));
        if (folderId) form.append("folderId", folderId);
        const uploaded = await api<MediaItem[]>("/api/media", "POST", form);
        toast.success(uploaded.length === 1 ? "File uploaded" : `${uploaded.length} files uploaded`);
        setPage(1);
        reload();
      } catch (e) {
        showError(e);
      } finally {
        setUploading(false);
      }
    },
    [folderId]
  );

  const { getRootProps, getInputProps, isDragActive } = useDropzone({
    onDropAccepted: upload,
    onDropRejected: (rejections) =>
      toast.error(`${rejections[0].file.name}: ${rejections[0].errors[0].message}`),
    accept: accept?.length ? Object.fromEntries(accept.map((t) => [t, []])) : undefined,
    maxSize: maxFileSize,
    disabled: uploading,
  });

  const addFolder = async () => {
    const name = folderName?.trim();
    if (!name) return;
    setFolderName(null);
    try {
      await api("/api/media/folders", "POST", { name, parentFolderId: folderId || null });
      reload();
    } catch (e) {
      showError(e);
    }
  };

  const removeSelected = async () => {
    const sure = await confirm({
      title: selected.length === 1 ? "Delete this file?" : `Delete ${selected.length} files?`,
      description: "Records that use a deleted file will show a broken link.",
      action: "Delete",
    });
    if (!sure) return;
    try {
      await Promise.all(selected.map((id) => api(`/api/media/${id}`, "DELETE")));
      toast.success("Deleted");
    } catch (e) {
      showError(e);
    }
    reload();
  };

  const openFolder = (id: string) => {
    setFolderId(id);
    setPage(1);
  };

  return (
    <div className="space-y-4">
      <div
        {...getRootProps()}
        className={cn(
          "cursor-pointer rounded-lg border-2 border-dashed border-input/60 bg-background p-6 text-center text-sm text-muted-foreground transition-colors hover:border-primary hover:bg-accent/40",
          isDragActive && "border-primary bg-accent"
        )}
      >
        <input {...getInputProps({ "aria-label": "Upload files" })} />
        <Upload className="mx-auto mb-2 h-6 w-6 text-primary" />
        {uploading ? "Uploading…" : "Drop files here, or click to choose them"}
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <Input
          placeholder="Search by name"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          className="w-56"
        />
        {!accept?.length && (
          <NativeSelect aria-label="File type" value={type} onChange={(e) => { setType(e.target.value); setPage(1); }}>
            {TYPES.map((t) => <option key={t.value} value={t.value}>{t.label}</option>)}
          </NativeSelect>
        )}
        <NativeSelect aria-label="Sort" value={sort} onChange={(e) => { setSort(e.target.value); setPage(1); }}>
          {SORTS.map((s) => <option key={s.value} value={s.value}>{s.label}</option>)}
        </NativeSelect>
        <Button type="button" variant="outline" size="icon" onClick={() => setAsList(!asList)} aria-label={asList ? "Show as grid" : "Show as list"}>
          {asList ? <Grid3X3 className="h-4 w-4" /> : <List className="h-4 w-4" />}
        </Button>
        {selected.length > 0 && (
          <Button type="button" variant="destructive" onClick={removeSelected}>
            <Trash2 /> Delete {selected.length}
          </Button>
        )}
      </div>

      <div className="flex flex-wrap items-center gap-2" aria-label="Folders">
        <Button type="button" size="sm" variant={folderId ? "outline" : "default"} onClick={() => openFolder("")}>
          All files
        </Button>
        {folders.map((folder) => (
          <Button key={folder.id} type="button" size="sm" variant={folderId === folder.id ? "default" : "outline"} onClick={() => openFolder(folder.id)}>
            <Folder />
            {folder.path.slice(1)} ({folder.asset_count})
          </Button>
        ))}
        <Button type="button" size="sm" variant="ghost" onClick={() => setFolderName("")}>
          <FolderPlus /> New folder
        </Button>
      </div>

      {error && <ErrorMessage>{error}</ErrorMessage>}
      {!items && !error && <Loading />}
      {items?.length === 0 && (
        <EmptyState icon={ImageIcon} title="No files found">
          {query || type ? "Try another name or type." : "Upload the first one above."}
        </EmptyState>
      )}

      <ul className={asList ? "space-y-2" : "grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-5"}>
        {items?.map((item) => (
          <li
            key={item.id}
            className={cn(
              "relative overflow-hidden rounded-lg border bg-card shadow-xs transition-colors hover:border-primary",
              selected.includes(item.id) && "border-primary ring-1 ring-primary"
            )}
          >
            <button
              type="button"
              onClick={() => (onPick ? onPick(item) : setDetails(item))}
              className={cn("w-full text-left focus-visible:-outline-offset-2", asList && "flex items-center gap-3")}
            >
              <span className={cn("flex items-center justify-center bg-muted", asList ? "h-14 w-14 shrink-0" : "h-32 w-full")}>
                {item.mime_type.startsWith("image/") ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={item.s3_url} alt={item.alternative_text ?? ""} className="h-full w-full object-cover" />
                ) : (
                  <FileIcon className="h-8 w-8 text-muted-foreground" />
                )}
              </span>
              <span className="block min-w-0 p-3">
                <span className="block truncate text-sm font-medium">{item.filename}</span>
                <span className="text-xs text-muted-foreground">{formatSize(item.size)}</span>
              </span>
            </button>
            {!onPick && (
              <input
                type="checkbox"
                aria-label={`Select ${item.filename}`}
                checked={selected.includes(item.id)}
                onChange={(e) =>
                  setSelected(e.target.checked ? [...selected, item.id] : selected.filter((id) => id !== item.id))
                }
                className="absolute right-2 top-2 h-4 w-4"
              />
            )}
          </li>
        ))}
      </ul>

      {totalPages > 1 && (
        <div className="flex items-center justify-center gap-3 text-sm">
          <Button type="button" variant="outline" size="sm" disabled={page === 1} onClick={() => setPage(page - 1)}>Previous</Button>
          <span className="whitespace-nowrap">Page {page} of {totalPages}</span>
          <Button type="button" variant="outline" size="sm" disabled={page >= totalPages} onClick={() => setPage(page + 1)}>Next</Button>
        </div>
      )}

      <Dialog open={folderName !== null} onOpenChange={() => setFolderName(null)}>
        <DialogContent className="sm:max-w-md" aria-describedby={undefined}>
          <DialogHeader>
            <DialogTitle>New folder</DialogTitle>
          </DialogHeader>
          <div className="space-y-2">
            <Label htmlFor="folder-name">Name</Label>
            <Input
              id="folder-name"
              value={folderName ?? ""}
              onChange={(e) => setFolderName(e.target.value)}
              // Not a form: this can be open inside a record's form, which would be submitted too.
              onKeyDown={(e) => e.key === "Enter" && !e.nativeEvent.isComposing && addFolder()}
            />
          </div>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => setFolderName(null)}>Cancel</Button>
            <Button type="button" disabled={!folderName?.trim()} onClick={addFolder}>Create folder</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {details && (
        <MediaDetails
          item={details}
          folders={folders}
          onClose={() => setDetails(null)}
          onChanged={() => {
            setDetails(null);
            reload();
          }}
        />
      )}
    </div>
  );
}
