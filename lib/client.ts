import { toast } from "sonner";

/** Calls the app's API. Throws an Error with the API's message if it fails. */
export async function api<T>(path: string, method = "GET", body?: unknown): Promise<T> {
  const isForm = body instanceof FormData;
  const response = await fetch(path, {
    method,
    headers: body && !isForm ? { "Content-Type": "application/json" } : undefined,
    body: body ? (isForm ? body : JSON.stringify(body)) : undefined,
  });
  const json = await response.json().catch(() => null);
  if (!response.ok)
    throw Object.assign(new Error(json?.error ?? `The request failed (${response.status})`), {
      status: response.status,
    });
  return json;
}

export const messageOf = (error: unknown) =>
  error instanceof Error ? error.message : "Something went wrong";

export const showError = (error: unknown) => toast.error(messageOf(error));
