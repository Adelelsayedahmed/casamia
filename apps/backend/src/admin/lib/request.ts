// Calls from the admin panels to the backend's own /admin routes, with the owner's session (the
// admin is served by the backend). A refused call throws an error with the backend's message, so
// a panel can show the owner why.

/** The backend's answer to a refused call: its message, and all it said beside it. */
export class Refused extends Error {
  constructor(
    message: string,
    readonly answer: Readonly<Record<string, unknown>>,
  ) {
    super(message);
  }
}

export async function call<T>(path: string, init: RequestInit = {}): Promise<T> {
  const response = await fetch(path, { credentials: "include", ...init });
  if (!response.ok) {
    // Without the backend's own message (a server on the way answered), a plain one naming the call.
    const answer = ((await response.json().catch(() => null)) ?? {}) as Record<string, unknown>;
    const fallback = `${init.method ?? "GET"} ${path}: ${String(response.status)}`;
    throw new Refused(typeof answer.message === "string" ? answer.message : fallback, answer);
  }
  return (await response.json()) as T;
}

/** A JSON POST. */
export const send = (body: unknown): RequestInit => ({
  method: "POST",
  headers: { "content-type": "application/json" },
  body: JSON.stringify(body),
});
