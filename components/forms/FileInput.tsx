"use client";

import { useState } from "react";
import { File as FileIcon, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { MediaBrowser } from "@/components/media/MediaBrowser";

type Props = {
  id?: string;
  /** URLs of the chosen files. */
  value: string[];
  onChange: (urls: string[]) => void;
  multiple?: boolean;
  accept?: string[];
  maxFileSize?: number;
  disabled?: boolean;
};

const isImage = (url: string) => /\.(avif|gif|jpe?g|png|svg|webp)$/i.test(url.split("?")[0]);
/** Uploaded files start with an id; people don't need to see it. */
const nameOf = (url: string) =>
  decodeURIComponent(url.split("/").pop() ?? url).replace(/^[0-9a-f]{16}-/, "");

export function FileInput({ id, value, onChange, multiple, accept, maxFileSize, disabled }: Props) {
  const [open, setOpen] = useState(false);
  return (
    <div className="space-y-2">
      {value.map((url) => (
        <div key={url} className="flex items-center gap-3 rounded-md border p-2">
          {isImage(url) ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={url} alt="" className="h-12 w-12 rounded object-cover" />
          ) : (
            <FileIcon className="h-6 w-6 text-muted-foreground" />
          )}
          <a href={url} target="_blank" rel="noopener noreferrer" className="flex-1 truncate text-sm text-primary underline">
            {nameOf(url)}
          </a>
          <Button
            type="button"
            variant="ghost"
            size="icon"
            disabled={disabled}
            aria-label={`Remove ${nameOf(url)}`}
            onClick={() => onChange(value.filter((v) => v !== url))}
          >
            <X className="h-4 w-4" />
          </Button>
        </div>
      ))}
      <Button id={id} type="button" variant="outline" disabled={disabled} onClick={() => setOpen(true)}>
        {value.length && !multiple ? "Replace file" : "Choose file"}
      </Button>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-4xl" aria-describedby={undefined}>
          <DialogHeader>
            <DialogTitle>Choose from the media library</DialogTitle>
          </DialogHeader>
          <MediaBrowser
            accept={accept}
            maxFileSize={maxFileSize}
            onPick={(item) => {
              onChange(multiple ? [...new Set([...value, item.s3_url])] : [item.s3_url]);
              setOpen(false);
            }}
          />
        </DialogContent>
      </Dialog>
    </div>
  );
}
