"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { ArrowDown, ArrowLeft, ArrowUp, Pencil, Plus, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { CellValue } from "@/components/CellValue";
import { ErrorMessage, Loading } from "@/components/PageState";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { api, messageOf, showError } from "@/lib/client";
import { fieldLabel, fieldsOf, findField, humanize, primaryKey } from "@/lib/schema";
import type { DataRecord, Schema } from "@/lib/types";

type Page = { schema: Schema; columns: string[]; data: DataRecord[]; total: number };
type Sort = { field: string; direction: "asc" | "desc" };

export default function RecordsPage() {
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
  const totalPages = Math.max(1, Math.ceil(total / pageSize));

  const remove = async (id: string) => {
    if (!confirm("Delete this record? This can't be undone.")) return;
    const url = `/api/data/${schemaName}/${encodeURIComponent(id)}`;
    try {
      try {
        await api(url, "DELETE");
      } catch (e) {
        // 409: the record has children. Ask again, with what else would go.
        if ((e as { status?: number }).status !== 409) throw e;
        if (!confirm(`${messageOf(e)}\n\nDelete everything?`)) return;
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
      <Link href="/admin/schemas" className="inline-flex items-center text-sm text-muted-foreground hover:text-foreground">
        <ArrowLeft className="mr-1 h-4 w-4" /> Schemas
      </Link>
      <div className="flex items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold">{humanize(schema.name)}</h1>
          <p className="text-sm text-muted-foreground">{schema.description}</p>
        </div>
        {allowed.create !== false && (
          <Button asChild>
            <Link href={`/admin/data/${schemaName}/new`}>
              <Plus className="mr-2 h-4 w-4" /> Add record
            </Link>
          </Button>
        )}
      </div>
      <Input
        placeholder="Search"
        aria-label="Search records"
        value={search}
        onChange={(e) => setSearch(e.target.value)}
        className="max-w-sm bg-background"
      />
      {error && <ErrorMessage>{error}</ErrorMessage>}
      <div className="overflow-x-auto rounded-lg border bg-card">
        <table className="w-full text-sm">
          <thead className="border-b text-left text-muted-foreground">
            <tr>
              {columns.map((name) => {
                const field = findField(schema, name);
                const label = field ? fieldLabel(field) : humanize(name);
                const direction = sort?.field === name ? sort.direction : null;
                return (
                  <th key={name} className="whitespace-nowrap px-4 py-3 font-medium" aria-sort={direction ? (direction === "asc" ? "ascending" : "descending") : undefined}>
                    {field && sortable.includes(name) ? (
                      <button type="button" onClick={() => toggleSort(name)} className="inline-flex items-center gap-1 hover:text-foreground">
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
              <tr key={record[pk]}>
                {columns.map((name) => (
                  <td key={name} className="max-w-64 truncate px-4 py-3">
                    <CellValue value={record[name]} field={findField(schema, name)} />
                  </td>
                ))}
                <td className="whitespace-nowrap px-4 py-2 text-right">
                  {allowed.update !== false && (
                    <Button asChild variant="ghost" size="icon">
                      <Link href={`/admin/data/${schemaName}/${encodeURIComponent(record[pk])}/edit`} aria-label="Edit record">
                        <Pencil className="h-4 w-4" />
                      </Link>
                    </Button>
                  )}
                  {allowed.delete !== false && (
                    <Button variant="ghost" size="icon" aria-label="Delete record" onClick={() => remove(String(record[pk]))}>
                      <Trash2 className="h-4 w-4" />
                    </Button>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        {data.length === 0 && <p className="p-8 text-center text-sm text-muted-foreground">No records found</p>}
      </div>
      <div className="flex flex-wrap items-center justify-between gap-3 text-sm text-muted-foreground">
        <span>{total} {total === 1 ? "record" : "records"}</span>
        <div className="flex items-center gap-3">
          <select
            aria-label="Records per page"
            className="h-9 rounded-md border bg-background px-2"
            value={pageSize}
            onChange={(e) => {
              setPageSize(Number(e.target.value));
              setPage(1);
            }}
          >
            {[10, 25, 50, 100].map((n) => <option key={n} value={n}>{n} per page</option>)}
          </select>
          <Button variant="outline" size="sm" disabled={page <= 1} onClick={() => setPage(page - 1)}>Previous</Button>
          Page {page} of {totalPages}
          <Button variant="outline" size="sm" disabled={page >= totalPages} onClick={() => setPage(page + 1)}>Next</Button>
        </div>
      </div>
    </>
  );
}
