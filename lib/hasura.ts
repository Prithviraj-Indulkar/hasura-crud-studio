// Everything the app sends to Hasura goes through this file. Server only.

export class ApiError extends Error {
  constructor(
    public status: number,
    message: string
  ) {
    super(message);
  }
}

function connection() {
  const endpoint = process.env.HASURA_GRAPHQL_ENDPOINT;
  if (!endpoint) {
    throw new ApiError(500, "HASURA_GRAPHQL_ENDPOINT is not set. See the README.");
  }
  // Accept the address with or without /v1/graphql.
  return endpoint.replace(/\/+$/, "").replace(/\/v1\/graphql$/, "");
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Json = any;

async function post(path: string, body: unknown): Promise<Json> {
  const base = connection();
  let response: Response;
  try {
    response = await fetch(base + path, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-hasura-admin-secret": process.env.HASURA_ADMIN_SECRET ?? "",
      },
      body: JSON.stringify(body),
      cache: "no-store",
    });
  } catch {
    throw new ApiError(502, "Can't reach Hasura. Check that it's running and HASURA_GRAPHQL_ENDPOINT.");
  }
  const text = await response.text();
  let json: Json;
  try {
    json = JSON.parse(text);
  } catch {
    throw new ApiError(502, `Hasura answered with status ${response.status} and no JSON.`);
  }
  if (!response.ok) {
    const detail = json?.internal?.error?.message ?? json?.error ?? response.statusText;
    throw new ApiError(502, `Hasura: ${detail}`);
  }
  return json;
}

export async function graphql<T = Json>(query: string, variables: object = {}): Promise<T> {
  const { data, errors } = await post("/v1/graphql", { query, variables });
  if (errors?.length) {
    const { message, extensions } = errors[0];
    const code: string = extensions?.code ?? "";
    if (code === "access-denied")
      throw new ApiError(502, "Hasura refused the admin secret. Check HASURA_ADMIN_SECRET.");
    const isUserError = code === "constraint-violation" || code === "data-exception";
    throw new ApiError(isUserError ? 400 : 502, message);
  }
  return data;
}

export const metadata = (body: unknown) => post("/v1/metadata", body);

/** Runs SQL; returns the rows of a SELECT as arrays of strings, without the header. */
export async function sql(statement: string, readOnly = false): Promise<string[][]> {
  const { result } = await post("/v2/query", {
    type: "run_sql",
    args: { source: "default", sql: statement, read_only: readOnly },
  });
  return (result ?? []).slice(1);
}
