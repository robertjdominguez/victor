/**
 * The HTTP client every domain's API module shares: the error contract
 * (mirrors server/http) and one `request`. No domain names here.
 */

export interface ApiIssue {
  path: string[];
  code: string;
  message: string;
}

export interface ApiErrorBody {
  error: {
    code:
      | "NOT_FOUND"
      | "VALIDATION_FAILED"
      | "MALFORMED_BODY"
      | "UNKNOWN_PATH"
      | "METHOD_NOT_ALLOWED"
      | "INTERNAL"
      | (string & {});
    message: string;
    issues: ApiIssue[];
  };
}

/** A well-formed failure the API chose to return. */
export class ApiError extends Error {
  readonly status: number;
  readonly body: ApiErrorBody;

  constructor(status: number, body: ApiErrorBody) {
    super(body.error.message);
    this.name = "ApiError";
    this.status = status;
    this.body = body;
  }
}

/** A network-shaped failure (DNS, refused, CORS, timeout). */
export class NetworkError extends Error {
  constructor(cause: unknown) {
    super("could not reach the API", { cause });
    this.name = "NetworkError";
  }
}

// The server render may need a different address than the browser: in
// compose, API_URL is the api on the internal network. Unset, both use
// the public one.
const API_URL = (
  (typeof window === "undefined" ? process.env.API_URL : undefined) ||
  process.env.NEXT_PUBLIC_API_URL ||
  "http://localhost:3000"
).replace(/\/+$/, "");

/**
 * A single call. Throws ApiError on a well-formed 4xx/5xx and
 * NetworkError on a transport failure, so callers can say "couldn't
 * reach the API" or "the API said no" — in that order.
 */
export async function request<T>(
  path: string,
  init: RequestInit = {},
): Promise<T> {
  let res: Response;
  try {
    res = await fetch(`${API_URL}${path}`, {
      ...init,
      headers: {
        ...(init.body ? { "content-type": "application/json" } : {}),
        ...init.headers,
      },
      // A read or write is a "now" question; the browser refetches.
      cache: "no-store",
    });
  } catch (cause) {
    throw new NetworkError(cause);
  }

  if (res.status === 204) return undefined as T;

  const text = await res.text();
  let body: unknown;
  if (text !== "") {
    try {
      body = JSON.parse(text);
    } catch {
      body = text;
    }
  }

  if (!res.ok) {
    const errBody =
      body &&
      typeof body === "object" &&
      "error" in body &&
      typeof (body as { error: unknown }).error === "object"
        ? (body as ApiErrorBody)
        : {
            error: {
              code: "UNKNOWN",
              message: String(body),
              issues: [],
            },
          };
    throw new ApiError(res.status, errBody);
  }

  return body as T;
}
