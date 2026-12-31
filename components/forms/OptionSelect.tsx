"use client";

import { useEffect, useState } from "react";
import { Check, ChevronDown, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { api, showError } from "@/lib/client";
import type { Option } from "@/lib/types";

type Props = {
  id?: string;
  /** Schema or table to choose records from. */
  target: string;
  labelField?: string;
  /** Ids of the chosen records. */
  value: string[];
  onChange: (value: string[]) => void;
  multiple?: boolean;
  placeholder?: string;
  disabled?: boolean;
};

/** Labels for ids that are already chosen. */
export function useOptionLabels(target: string, ids: string[], labelField = "") {
  const [labels, setLabels] = useState<Record<string, string>>({});
  const missing = target ? ids.filter((id) => !(id in labels)).join(",") : "";
  useEffect(() => {
    if (!missing) return;
    let active = true;
    const query = new URLSearchParams({ ids: missing, labelField });
    api<Option[]>(`/api/options/${target}?${query}`)
      .then((options) => {
        if (!active) return;
        const found = Object.fromEntries(options.map((o) => [o.value, o.label]));
        // An id without a record shows as itself, and isn't asked for again.
        for (const id of missing.split(",")) found[id] ??= id;
        setLabels((current) => ({ ...current, ...found }));
      })
      .catch(showError);
    return () => {
      active = false;
    };
  }, [target, labelField, missing]);
  return [labels, setLabels] as const;
}

export function OptionSelect({
  id,
  target,
  labelField = "",
  value,
  onChange,
  multiple,
  placeholder = "Select…",
  disabled,
}: Props) {
  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState("");
  const [options, setOptions] = useState<Option[] | null>(null);
  const [labels, setLabels] = useOptionLabels(target, value, labelField);

  useEffect(() => {
    if (!open) return;
    let active = true;
    const timer = setTimeout(
      () => {
        api<Option[]>(`/api/options/${target}?${new URLSearchParams({ search, labelField })}`)
          .then((result) => active && setOptions(result))
          .catch((error) => active && (setOptions([]), showError(error)));
      },
      search ? 250 : 0
    );
    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [open, search, target, labelField]);

  const choose = (option: Option) => {
    setLabels((current) => ({ ...current, [option.value]: option.label }));
    if (!multiple) {
      onChange([option.value]);
      setOpen(false);
    } else if (value.includes(option.value)) {
      onChange(value.filter((v) => v !== option.value));
    } else {
      onChange([...value, option.value]);
    }
  };

  return (
    <div className="space-y-2">
      <div className="flex gap-2">
        <Popover open={open} onOpenChange={setOpen}>
          <PopoverTrigger asChild>
            <Button
              id={id}
              type="button"
              variant="outline"
              role="combobox"
              aria-expanded={open}
              aria-label={multiple ? placeholder : undefined}
              disabled={disabled}
              className="min-w-0 flex-1 justify-between border-input px-3 font-normal"
            >
              <span className="truncate">
                {!multiple && value[0] ? (labels[value[0]] ?? "…") : placeholder}
              </span>
              <ChevronDown className="ml-2 h-4 w-4 shrink-0 opacity-50" />
            </Button>
          </PopoverTrigger>
          <PopoverContent align="start" className="w-72 p-0">
            <Input
              autoFocus
              placeholder="Search…"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="rounded-b-none border-0 border-b shadow-none focus-visible:ring-0"
            />
            <ul role="listbox" className="max-h-64 overflow-auto p-1">
              {options?.map((option) => (
                <li key={option.value} role="option" aria-selected={value.includes(option.value)}>
                  <button
                    type="button"
                    onClick={() => choose(option)}
                    className="flex w-full items-center justify-between rounded px-3 py-2 text-left text-sm hover:bg-accent hover:text-accent-foreground"
                  >
                    <span className="truncate">{option.label}</span>
                    {value.includes(option.value) && <Check className="h-4 w-4 shrink-0 text-primary" />}
                  </button>
                </li>
              ))}
              {options?.length === 0 && (
                <li className="px-3 py-2 text-sm text-muted-foreground">Nothing found</li>
              )}
              {options?.length === 50 && (
                <li className="px-3 py-2 text-xs text-muted-foreground">
                  Showing the first 50. Search to find others.
                </li>
              )}
            </ul>
          </PopoverContent>
        </Popover>
        {!multiple && value[0] && !disabled && (
          <Button type="button" variant="ghost" size="icon" aria-label="Clear selection" onClick={() => onChange([])}>
            <X className="h-4 w-4" />
          </Button>
        )}
      </div>
      {multiple && value.length > 0 && (
        <ul className="flex flex-wrap gap-2">
          {value.map((chosen) => (
            <li key={chosen} className="flex items-center gap-1 rounded-full bg-accent py-1 pl-3 pr-1 text-sm text-accent-foreground">
              {labels[chosen] ?? "…"}
              <button
                type="button"
                disabled={disabled}
                aria-label={`Remove ${labels[chosen] ?? chosen}`}
                onClick={() => onChange(value.filter((v) => v !== chosen))}
                className="rounded-full p-1 hover:bg-background"
              >
                <X className="h-3 w-3" />
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
