"use client";

import { Plus, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { RichText } from "./RichText";

type Props = {
  value: string[] | null;
  onChange: (value: string[]) => void;
  richText?: boolean;
  placeholder?: string;
  maxItems?: number;
  disabled?: boolean;
};

export function TextList({ value, onChange, richText, placeholder, maxItems, disabled }: Props) {
  const items = value ?? [];
  const change = (index: number, text: string) =>
    onChange(items.map((item, i) => (i === index ? text : item)));

  return (
    <div className="space-y-2">
      {items.map((item, index) => (
        <div key={index} className="flex items-start gap-2">
          <div className="flex-1">
            {richText ? (
              <RichText value={item} onChange={(html) => change(index, html)} disabled={disabled} />
            ) : (
              <Input
                aria-label={`Item ${index + 1}`}
                value={item}
                onChange={(e) => change(index, e.target.value)}
                placeholder={placeholder}
                disabled={disabled}
              />
            )}
          </div>
          <Button
            type="button"
            variant="ghost"
            size="icon"
            disabled={disabled}
            aria-label={`Remove item ${index + 1}`}
            onClick={() => onChange(items.filter((_, i) => i !== index))}
          >
            <X className="h-4 w-4" />
          </Button>
        </div>
      ))}
      <Button
        type="button"
        variant="outline"
        size="sm"
        disabled={disabled || (!!maxItems && items.length >= maxItems)}
        onClick={() => onChange([...items, ""])}
      >
        <Plus className="mr-2 h-4 w-4" /> Add item
      </Button>
    </div>
  );
}
