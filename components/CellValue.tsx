import { Badge } from "@/components/ui/badge";
import type { DataRecord, Field } from "@/lib/types";

const Empty = () => <span className="text-muted-foreground">–</span>;

/** The label in a related record, which arrives as its key plus its display field. */
const labelOf = (record: DataRecord) => String(Object.values(record).at(-1) ?? "");

/** One cell of the records table. `field` is undefined for relationships. */
export function CellValue({ value, field }: { value: unknown; field?: Field }) {
  if (value == null || value === "") return <Empty />;
  if (!field) {
    if (!Array.isArray(value)) return labelOf(value as DataRecord);
    return value.length ? `${value.length} linked` : <Empty />;
  }
  if (typeof value === "boolean")
    return <Badge variant={value ? "default" : "secondary"}>{value ? "Yes" : "No"}</Badge>;
  if (field.type === "timestamp")
    return new Date(String(value)).toLocaleString(undefined, { dateStyle: "medium", timeStyle: "short" });
  if (field.type === "enum")
    return (
      <Badge variant="secondary">
        {field.ui_config?.options?.find((o) => o.value === value)?.label ?? String(value)}
      </Badge>
    );
  if (field.type === "decimal" && field.precision) return Number(value).toFixed(field.precision);
  if (field.type === "image")
    // eslint-disable-next-line @next/next/no-img-element
    return <img src={String(value)} alt="" className="h-10 w-10 rounded-md border object-cover" />;
  if (Array.isArray(value)) return value.join(", ") || <Empty />;
  if (typeof value === "object") return JSON.stringify(value);
  if (field.ui_config?.widget === "rich_text")
    return String(value).replace(/<[^>]*>/g, " ").replace(/&nbsp;/g, " ").trim() || <Empty />;
  return String(value);
}
