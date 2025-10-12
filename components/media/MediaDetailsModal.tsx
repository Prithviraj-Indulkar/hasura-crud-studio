"use client";

import React, { useState } from "react";
import { X, Trash2, Download, Link as LinkIcon, FileText } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { MediaItem } from "@/lib/services/MediaService";

interface MediaDetailsModalProps {
  media: MediaItem;
  onClose: () => void;
  onUpdate: () => void;
}

export function MediaDetailsModal({
  media,
  onClose,
  onUpdate,
}: MediaDetailsModalProps) {
  const [formData, setFormData] = useState({
    filename: media.filename,
    alternative_text: media.alternative_text || "",
    caption: media.caption || "",
    location: "Media Library",
  });
  const [saving, setSaving] = useState(false);

  const formatFileSize = (bytes: number) => {
    if (bytes === 0) return "0 Bytes";
    const k = 1024;
    const sizes = ["Bytes", "KB", "MB", "GB"];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + " " + sizes[i];
  };

  const formatDate = (dateString: string) => {
    return new Date(dateString).toLocaleDateString("en-US", {
      month: "numeric",
      day: "numeric",
      year: "numeric",
    });
  };

  const getFileIcon = (mimeType: string) => {
    if (mimeType.startsWith("image/"))
      return <FileText className="w-8 h-8 text-primary" />;
    if (mimeType.startsWith("video/"))
      return <FileText className="w-8 h-8 text-primary" />;
    if (mimeType.startsWith("audio/"))
      return <FileText className="w-8 h-8 text-primary" />;
    return <FileText className="w-8 h-8 text-muted-foreground" />;
  };

  const handleSave = async () => {
    setSaving(true);
    try {
      const response = await fetch(`/api/media/${media.id}`, {
        method: "PUT",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          filename: formData.filename,
          alternative_text: formData.alternative_text,
          caption: formData.caption,
        }),
      });

      if (!response.ok) {
        throw new Error("Failed to update media");
      }

      onUpdate();
    } catch (error) {
      console.error("Error updating media:", error);
      // TODO: Show error toast
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!confirm("Are you sure you want to delete this file?")) {
      return;
    }

    try {
      const response = await fetch(`/api/media/${media.id}`, {
        method: "DELETE",
      });

      if (!response.ok) {
        throw new Error("Failed to delete media");
      }

      onUpdate();
    } catch (error) {
      console.error("Error deleting media:", error);
      // TODO: Show error toast
    }
  };

  const handleDownload = () => {
    const link = document.createElement("a");
    link.href = media.s3_url || "";
    link.download = media.filename;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const handleCopyUrl = () => {
    navigator.clipboard.writeText(media.s3_url || "");
    // TODO: Show success toast
  };

  return (
    <Dialog open={true} onOpenChange={onClose}>
      <DialogContent className="max-w-4xl">
        <DialogHeader>
          <div className="flex items-center justify-between">
            <DialogTitle className="text-xl font-semibold">Details</DialogTitle>
            <Button variant="ghost" size="sm" onClick={onClose}>
              <X className="w-4 h-4" />
            </Button>
          </div>
        </DialogHeader>

        <div className="grid grid-cols-2 gap-6">
          {/* Left Panel - Preview & Actions */}
          <div className="space-y-4">
            {/* Action Buttons */}
            <div className="flex space-x-2">
              <Button
                variant="outline"
                size="sm"
                onClick={handleDelete}
                className="text-destructive hover:bg-destructive hover:text-destructive-foreground"
              >
                <Trash2 className="w-4 h-4" />
              </Button>
              <Button variant="outline" size="sm" onClick={handleDownload}>
                <Download className="w-4 h-4" />
              </Button>
              <Button variant="outline" size="sm" onClick={handleCopyUrl}>
                <LinkIcon className="w-4 h-4" />
              </Button>
            </div>

            {/* File Preview */}
            <div className="bg-background border rounded-lg p-8 flex items-center justify-center min-h-[300px]">
              {media.mime_type.startsWith("image/") ? (
                <img
                  src={media.s3_url}
                  alt={media.filename}
                  className="max-w-full max-h-full object-contain"
                />
              ) : (
                <div className="text-center">
                  {getFileIcon(media.mime_type)}
                  <p className="text-muted-foreground mt-2 text-sm">
                    {media.filename}
                  </p>
                </div>
              )}
            </div>
          </div>

          {/* Right Panel - Metadata */}
          <div className="space-y-6">
            {/* Static Metadata */}
            <div className="space-y-4">
              <div>
                <Label className="text-sm font-medium text-muted-foreground">
                  SIZE
                </Label>
                <p className="font-medium">{formatFileSize(media.size)}</p>
              </div>

              <div>
                <Label className="text-sm font-medium text-muted-foreground">
                  DIMENSIONS
                </Label>
                <p className="font-medium">
                  {media.width && media.height
                    ? `${media.width} × ${media.height}`
                    : "—"}
                </p>
              </div>

              <div>
                <Label className="text-sm font-medium text-muted-foreground">
                  DATE
                </Label>
                <p className="font-medium">{formatDate(media.created_at)}</p>
              </div>

              <div>
                <Label className="text-sm font-medium text-muted-foreground">
                  EXTENSION
                </Label>
                <p className="font-medium">{media.file_extension}</p>
              </div>

              <div>
                <Label className="text-sm font-medium text-muted-foreground">
                  ASSET ID
                </Label>
                <p className="font-medium">{media.id}</p>
              </div>
            </div>

            {/* Editable Fields */}
            <div className="space-y-4">
              <div>
                <Label htmlFor="filename" className="text-sm font-medium">
                  File name
                </Label>
                <Input
                  id="filename"
                  value={formData.filename}
                  onChange={(e) =>
                    setFormData((prev) => ({
                      ...prev,
                      filename: e.target.value,
                    }))
                  }
                  className="mt-1"
                />
              </div>

              <div>
                <Label htmlFor="alt-text" className="text-sm font-medium">
                  Alternative text
                </Label>
                <Input
                  id="alt-text"
                  value={formData.alternative_text}
                  onChange={(e) =>
                    setFormData((prev) => ({
                      ...prev,
                      alternative_text: e.target.value,
                    }))
                  }
                  className="mt-1"
                  placeholder="This text will be displayed if the asset can't be shown."
                />
              </div>

              <div>
                <Label htmlFor="caption" className="text-sm font-medium">
                  Caption
                </Label>
                <Input
                  id="caption"
                  value={formData.caption}
                  onChange={(e) =>
                    setFormData((prev) => ({
                      ...prev,
                      caption: e.target.value,
                    }))
                  }
                  className="mt-1"
                />
              </div>

              <div>
                <Label htmlFor="location" className="text-sm font-medium">
                  Location
                </Label>
                <Select
                  value={formData.location}
                  onValueChange={(value) =>
                    setFormData((prev) => ({ ...prev, location: value }))
                  }
                >
                  <SelectTrigger className="mt-1">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="Media Library">Media Library</SelectItem>
                    <SelectItem value="Documents">Documents</SelectItem>
                    <SelectItem value="Images">Images</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>
          </div>
        </div>

        {/* Footer Actions */}
        <div className="flex justify-end space-x-3 pt-6 border-t">
          <Button variant="outline" onClick={onClose}>
            Cancel
          </Button>
          <Button variant="outline">Replace Media</Button>
          <Button onClick={handleSave} disabled={saving}>
            {saving ? "Saving..." : "Finish"}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
