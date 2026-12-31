"use client";

import { useState } from "react";
import { File as FileIcon } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { api, showError } from "@/lib/client";
import type { MediaFolder, MediaItem } from "@/lib/types";
import { formatSize } from "./MediaBrowser";

type Props = {
  item: MediaItem;
  folders: MediaFolder[];
  onClose: () => void;
  onChanged: () => void;
};

export function MediaDetails({ item, folders, onClose, onChanged }: Props) {
  const [values, setValues] = useState({
    filename: item.filename,
    alternative_text: item.alternative_text ?? "",
    caption: item.caption ?? "",
    folder_id: item.folder_id ?? "",
  });

  const run = async (action: () => Promise<unknown>, message: string) => {
    try {
      await action();
      toast.success(message);
      onChanged();
    } catch (error) {
      showError(error);
    }
  };
  const save = () =>
    run(
      () => api(`/api/media/${item.id}`, "PUT", { ...values, folder_id: values.folder_id || null }),
      "Changes saved"
    );
  const remove = () => {
    if (confirm(`Delete ${item.filename} from the library?`))
      run(() => api(`/api/media/${item.id}`, "DELETE"), "Deleted");
  };
  const copyUrl = async () => {
    try {
      await navigator.clipboard.writeText(new URL(item.s3_url, location.href).href);
      toast.success("Address copied");
    } catch {
      toast.error("The browser didn't allow copying");
    }
  };

  const text = (key: "filename" | "alternative_text" | "caption", label: string) => (
    <div className="space-y-1">
      <Label htmlFor={key}>{label}</Label>
      <Input id={key} value={values[key]} onChange={(e) => setValues({ ...values, [key]: e.target.value })} />
    </div>
  );

  return (
    <Dialog open onOpenChange={onClose}>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-2xl" aria-describedby={undefined}>
        <DialogHeader>
          <DialogTitle>File details</DialogTitle>
        </DialogHeader>
        <div className="grid gap-6 sm:grid-cols-2">
          <div className="space-y-3">
            <div className="flex min-h-48 items-center justify-center rounded-md bg-muted p-2">
              {item.mime_type.startsWith("image/") ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={item.s3_url} alt={values.alternative_text} className="max-h-64 object-contain" />
              ) : (
                <FileIcon className="h-10 w-10 text-muted-foreground" />
              )}
            </div>
            <p className="text-sm text-muted-foreground">
              {item.mime_type}, {formatSize(item.size)}, {new Date(item.created_at).toLocaleDateString()}
            </p>
            <div className="flex gap-2">
              <Button type="button" variant="outline" size="sm" onClick={copyUrl}>Copy address</Button>
              <Button asChild variant="outline" size="sm">
                <a href={item.s3_url} download={item.filename} target="_blank" rel="noopener noreferrer">Download</a>
              </Button>
            </div>
          </div>
          <div className="space-y-3">
            {text("filename", "File name")}
            {text("alternative_text", "Alternative text")}
            {text("caption", "Caption")}
            <div className="space-y-1">
              <Label htmlFor="folder">Folder</Label>
              <select
                id="folder"
                className="h-9 w-full rounded-md border bg-background px-2 text-sm"
                value={values.folder_id}
                onChange={(e) => setValues({ ...values, folder_id: e.target.value })}
              >
                <option value="">None</option>
                {folders.map((f) => <option key={f.id} value={f.id}>{f.path.slice(1)}</option>)}
              </select>
            </div>
          </div>
        </div>
        <div className="flex justify-between">
          <Button type="button" variant="ghost" className="text-destructive" onClick={remove}>Delete</Button>
          <Button type="button" onClick={save}>Save changes</Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
