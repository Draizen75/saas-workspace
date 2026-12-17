export type ApiRequestResult<T> =
  | { ok: true; data: T; status: number }
  | { ok: false; errorMessage: string; status: number };

/**
 * Shared client-side JSON fetch wrapper that normalizes API error responses
 * and network errors into a consistent discriminated result.
 */
export async function apiRequest<T = unknown>(
  url: string,
  init?: RequestInit
): Promise<ApiRequestResult<T>> {
  try {
    const res = await fetch(url, {
      ...init,
      headers: {
        ...(init?.body ? { "Content-Type": "application/json" } : {}),
        ...init?.headers,
      },
    });

    const payload = await res.json().catch(() => ({}));
    if (!res.ok) {
      const message =
        typeof payload?.error === "string"
          ? payload.error
          : payload?.error?.message ?? "Request failed";
      return { ok: false, errorMessage: message, status: res.status };
    }

    return { ok: true, data: payload?.data as T, status: res.status };
  } catch {
    return {
      ok: false,
      errorMessage: "Network error. Please try again.",
      status: 0,
    };
  }
}
