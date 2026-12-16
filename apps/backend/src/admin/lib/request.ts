// Calls from the admin panels to the backend's own /admin routes, with the owner's session (the
// admin is served by the backend). A refused call throws an error with the backend's message, so
// a panel can show the owner why.

/** The backend's message in a refused answer, or a plain one naming the call. */
async function messageOf(response: Response, fallback: string): Promise<string> {
  const body = (await response.json().catch(() => null)) as { message?: unknown } | null;
  return typeof body?.message === "string" ? body.message : fallback;
}

export async function call<T>(path: string, init: RequestInit = {}): Promise<T> {
  const response = await fetch(path, { credentials: "include", ...init });
  if (!response.ok) {
    const fallback = `${init.method ?? "GET"} ${path}: ${String(response.status)}`;
    throw new Error(await messageOf(response, fallback));
  }
  return (await response.json()) as T;
}

/** A JSON POST. */
export const send = (body: unknown): RequestInit => ({
  method: "POST",
  headers: { "content-type": "application/json" },
  body: JSON.stringify(body),
});
