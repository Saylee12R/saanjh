import type { ApiResponse, ValidationErrorDetail } from "@/types/api";

const API_BASE_URL =
  process.env.NEXT_PUBLIC_API_URL?.replace(/\/$/, "") ||
  "http://localhost:5000/api/v1";

export class ApiClientError extends Error {
  readonly status: number;
  readonly errors?: ValidationErrorDetail[];

  constructor(
    message: string,
    status: number,
    errors?: ValidationErrorDetail[]
  ) {
    super(message);
    this.name = "ApiClientError";
    this.status = status;
    this.errors = errors;
  }
}

export type QueryParams = Record<
  string,
  string | number | boolean | undefined | null
>;

function buildUrl(path: string, query?: QueryParams): string {
  const normalizedPath = path.startsWith("/") ? path : `/${path}`;
  const url = new URL(`${API_BASE_URL}${normalizedPath}`);

  if (query) {
    for (const [key, value] of Object.entries(query)) {
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, String(value));
      }
    }
  }

  return url.toString();
}

async function request<T>(
  method: "GET" | "POST" | "PUT" | "PATCH" | "DELETE",
  path: string,
  options?: {
    query?: QueryParams;
    body?: unknown;
    headers?: HeadersInit;
    cache?: RequestCache;
    signal?: AbortSignal;
  }
): Promise<ApiResponse<T>> {
  const url = buildUrl(path, options?.query);

  const response = await fetch(url, {
    method,
    credentials: "include",
    cache: options?.cache,
    signal: options?.signal,
    headers: {
      ...(options?.body !== undefined && { "Content-Type": "application/json" }),
      ...options?.headers,
    },
    ...(options?.body !== undefined && {
      body: JSON.stringify(options.body),
    }),
  });

  let payload: ApiResponse<T> | null = null;
  try {
    payload = (await response.json()) as ApiResponse<T>;
  } catch {
    payload = null;
  }

  if (!response.ok || !payload?.success) {
    throw new ApiClientError(
      payload?.message || `Request failed with status ${response.status}`,
      response.status,
      payload?.errors
    );
  }

  return payload;
}

export const apiClient = {
  get: <T>(
    path: string,
    query?: QueryParams,
    options?: { cache?: RequestCache; signal?: AbortSignal; headers?: HeadersInit }
  ) => request<T>("GET", path, { query, ...options }),

  post: <T>(path: string, body?: unknown, options?: { signal?: AbortSignal }) =>
    request<T>("POST", path, { body, ...options }),

  put: <T>(path: string, body?: unknown, options?: { signal?: AbortSignal }) =>
    request<T>("PUT", path, { body, ...options }),

  patch: <T>(path: string, body?: unknown, options?: { signal?: AbortSignal }) =>
    request<T>("PATCH", path, { body, ...options }),

  delete: <T>(path: string, options?: { signal?: AbortSignal }) =>
    request<T>("DELETE", path, options),
};
