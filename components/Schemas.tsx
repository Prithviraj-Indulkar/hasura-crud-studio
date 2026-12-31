"use client";

import { createContext, useCallback, useContext, useEffect, useState } from "react";
import { api, messageOf } from "@/lib/client";
import type { Schema } from "@/lib/types";

type Schemas = { schemas: Schema[] | null; error: string; reload: () => Promise<void> };

const SchemasContext = createContext<Schemas>({ schemas: null, error: "", reload: async () => {} });

/** The list of schemas, shared by the menu and the Schemas page. */
export const useSchemas = () => useContext(SchemasContext);

export function SchemasProvider({ children }: { children: React.ReactNode }) {
  const [schemas, setSchemas] = useState<Schema[] | null>(null);
  const [error, setError] = useState("");

  const reload = useCallback(
    () =>
      api<Schema[]>("/api/schemas")
        .then((list) => {
          setSchemas(list);
          setError("");
        })
        .catch((e) => setError(messageOf(e))),
    []
  );
  useEffect(() => {
    reload();
  }, [reload]);

  return <SchemasContext.Provider value={{ schemas, error, reload }}>{children}</SchemasContext.Provider>;
}
