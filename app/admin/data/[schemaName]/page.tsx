"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { ArrowDown, ArrowUp, Pencil, Plus, Search, Settings2, Table2, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { CellValue } from "@/components/CellValue";
import { useConfirm } from "@/components/Confirm";
import { EmptyState, PageHeader } from "@/components/PageParts";
import { ErrorMessage, Loading } from "@/components/PageState";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { NativeSelect } from "@/components/ui/native-select";
import { api, messageOf, showError } from "@/lib/client";
import { fieldLabel, fieldsOf, findField, humanize, primaryKey } from "@/lib/schema";
import type { DataRecord, Field, Schema } from "@/lib/types";
import { cn } from "@/lib/utils";

type Page = { schema: Schema; columns: string[]; data: DataRecord[]; total: number };
type Sort = { field: string; direction: "asc" | "desc" };

const isNumber = (field?: Field) => (field?.type === "integer" || field?.type === "decimal") && !field.foreign_key;

export default function RecordsPage() {
  const confirm = useConfirm();
  const { schemaName } = useParams<{ schemaName: string }>();
  const [result, setResult] = useState<Page | null>(null);
  const [error, setError] = useState("");
  const [search, setSearch] = useState("");
  const [query, setQuery] = useState("");
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);
  const [sort, setSort] = useState<Sort | null>(null);
  const [version, setVersion] = useState(0);

  useEffect(() => {
    const timer = setTimeout(() => {
      setQuery(search);
      setPage(1);
    }, 300);
    return () => clearTimeout(timer);
  }, [search]);

  useEffect(() => {
    let active = true;
    const params = new URLSearchParams({
      page: String(page),
      pageSize: String(pageSize),
      search: query,
      ...(sort && { sort: sort.field, direction: sort.direction }),
    });
    api<Page>(`/api/data/${schemaName}?${params}`)
      .then((r) => {
        if (!active) return;
        setResult(r);
        setError("");
      })
      .catch((e) => active && setError(messageOf(e)));
    return () => {
      active = false;
    };
  }, [schemaName, page, pageSize, query, sort, version]);

  if (error && !result) return <ErrorMessage>{error}</ErrorMessage>;
  if (!result) return <Loading />;

  const { schema, columns, data, total } = result;
  const pk = primaryKey(schema).name;
  const allowed = schema.schema_definition.operations ?? {};
  const sortable = schema.ui_schema?.list_view?.sortable_columns ?? fieldsOf(schema).map((f) => f.name);
  const editUrl = (record: DataRecord) => `/admin/data/${schemaName}/${encodeURIComponent(record[pk])}/edit`;
  const totalPages = Math.max(1, Math.ceil(total / pageSize));

  const remove = async (id: string) => {
    const sure = await confirm({
      title: "Delete this record?",
      description: "This can't be undone.",
      action: "Delete",
    });
    if (!sure) return;
    const url = `/api/data/${schemaName}/${encodeURIComponent(id)}`;
    try {
      try {
        await api(url, "DELETE");
      } catch (e) {
        // 409: the record has children. Ask again, with what else would go.
        if ((e as { status?: number }).status !== 409) throw e;
        const all = await confirm({ title: "Delete everything?", description: messageOf(e), action: "Delete everything" });
        if (!all) return;
        await api(`${url}?cascade=true`, "DELETE");
      }
      toast.success("Record deleted");
      if (data.length === 1 && page > 1) setPage(page - 1);
      else setVersion((v) => v + 1);
    } catch (e) {
      showError(e);
    }
  };

  const toggleSort = (field: string) => {
    setSort({ field, direction: sort?.field === field && sort.direction === "asc" ? "desc" : "asc" });
    setPage(1);
  };

  return (
    <>
      <PageHeader title={humanize(schema.name)} description={schema.description}>
        <Button asChild variant="outline">
          <Link href={`/admin/schemas/edit?name=${schemaName}`}>
            <Settings2 /> Edit schema
          </Link>
        </Button>
        {allowed.create !== false && (
          <Button asChild>
            <Link href={`/admin/data/${schemaName}/new`}>
              <Plus /> Add record
            </Link>
          </Button>
        )}
      </PageHeader>
      <div className="relative max-w-sm">
        <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-muted-foreground" />
        <Input
          placeholder="Search"
          aria-label="Search records"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          className="pl-9"
        />
      </div>
      {error && <ErrorMessage>{error}</ErrorMessage>}
      <div className="relative overflow-x-auto rounded-lg border bg-card shadow-xs">
        <table className="w-full text-sm">
          <thead className="border-b bg-muted text-left text-muted-foreground">
            <tr>
              {columns.map((name) => {
                const field = findField(schema, name);
                const label = field ? fieldLabel(field) : humanize(name);
                const direction = sort?.field === name ? sort.direction : null;
                return (
                  <th key={name} className={cn("whitespace-nowrap px-4 py-3 font-medium", isNumber(field) && "text-right")} aria-sort={direction ? (direction === "asc" ? "ascending" : "descending") : undefined}>
                    {field && sortable.includes(name) ? (
                      <button type="button" onClick={() => toggleSort(name)} className="inline-flex items-center gap-1 hover:text-primary">
                        {label}
                        {direction === "asc" && <ArrowUp className="h-3 w-3" />}
                        {direction === "desc" && <ArrowDown className="h-3 w-3" />}
                      </button>
                    ) : (
                      label
                    )}
                  </th>
                );
              })}
              <th className="px-4 py-3"><span className="sr-only">Actions</span></th>
            </tr>
          </thead>
          <tbody className="divide-y">
            {data.map((record) => (
              <tr key={record[pk]} className="transition-colors hover:bg-muted">
                {columns.map((name, index) => {
                  const field = findField(schema, name);
                  const cell = <CellValue value={record[name]} field={field} />;
                  return (
                    <td key={name} className={cn("max-w-64 truncate px-4 py-3", isNumber(field) && "text-right tabular-nums")}>
                      {index === 0 && allowed.update !== false ? (
                        <Link href={editUrl(record)} className="font-medium hover:text-primary hover:underline">
                          {cell}
                        </Link>
                      ) : (
                        cell
                      )}
                    </td>
                  );
                })}
                <td className="whitespace-nowrap px-4 py-2 text-right">
                  {allowed.update !== false && (
                    <Button asChild variant="ghost" size="icon">
                      <Link href={editUrl(record)} aria-label="Edit record">
                        <Pencil />
                      </Link>
                    </Button>
                  )}
                  {allowed.delete !== false && (
                    <Button variant="ghostDestructive" size="icon" aria-label="Delete record" onClick={() => remove(String(record[pk]))}>
                      <Trash2 />
                    </Button>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        {data.length === 0 && (
          <EmptyState icon={query ? Search : Table2} title={query ? "No records found" : "No records yet"}>
            {query ? `Nothing matches "${query}".` : allowed.create !== false && "Add the first one to see it here."}
          </EmptyState>
        )}
      </div>
      <div className="flex flex-wrap items-center justify-between gap-3 text-sm text-muted-foreground">
        <span>{total} {total === 1 ? "record" : "records"}</span>
        <div className="flex items-center gap-3">
          <NativeSelect
            aria-label="Records per page"
            value={pageSize}
            onChange={(e) => {
              setPageSize(Number(e.target.value));
              setPage(1);
            }}
          >
            {[10, 25, 50, 100].map((n) => <option key={n} value={n}>{n} per page</option>)}
          </NativeSelect>
          <Button variant="outline" size="sm" disabled={page <= 1} onClick={() => setPage(page - 1)}>Previous</Button>
          <span className="whitespace-nowrap">Page {page} of {totalPages}</span>
          <Button variant="outline" size="sm" disabled={page >= totalPages} onClick={() => setPage(page + 1)}>Next</Button>
        </div>
      </div>
    </>
  );
}
