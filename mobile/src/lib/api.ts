import * as SecureStore from "expo-secure-store";
import * as FileSystem from "expo-file-system/legacy";
import * as Sharing from "expo-sharing";
import { Platform } from "react-native";
import { API_URL } from "./config";
import type { ApiFieldError } from "@/types";

// The sign-in token lives in the phone's secure storage (Keychain on iOS, Keystore on Android). On the
// web build (used only for testing) SecureStore does not exist, so localStorage is the fallback.
const TOKEN_KEY = "procuredesk.token";
let memoryToken: string | null = null; // read on every request without touching storage

export const tokenStore = {
  get: () => memoryToken,
  async load(): Promise<string | null> {
    try {
      memoryToken =
        Platform.OS === "web" ? window.localStorage.getItem(TOKEN_KEY) : await SecureStore.getItemAsync(TOKEN_KEY);
    } catch {
      memoryToken = null;
    }
    return memoryToken;
  },
  async set(token: string) {
    memoryToken = token;
    try {
      if (Platform.OS === "web") window.localStorage.setItem(TOKEN_KEY, token);
      else await SecureStore.setItemAsync(TOKEN_KEY, token);
    } catch {
      /* storage failed: the user simply has to sign in again next time */
    }
  },
  async clear() {
    memoryToken = null;
    try {
      if (Platform.OS === "web") window.localStorage.removeItem(TOKEN_KEY);
      else await SecureStore.deleteItemAsync(TOKEN_KEY);
    } catch {
      /* ignore */
    }
  },
};

// A tiny event emitter (React Native has no window events).
type Listener = () => void;
const expiredListeners = new Set<Listener>();
export const onAuthExpired = (fn: Listener) => {
  expiredListeners.add(fn);
  return () => {
    expiredListeners.delete(fn);
  };
};

export class ApiError extends Error {
  status: number;
  fieldErrors: Record<string, string>;

  constructor(message: string, status: number, errors?: ApiFieldError[]) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.fieldErrors = {};
    for (const e of errors ?? []) if (!(e.field in this.fieldErrors)) this.fieldErrors[e.field] = e.message;
  }
}

type Query = Record<string, string | number | boolean | undefined | null>;

interface RequestOptions {
  method?: "GET" | "POST" | "PATCH" | "DELETE";
  body?: unknown;
  form?: FormData;
  query?: Query;
  signal?: AbortSignal;
}

function buildUrl(path: string, query?: Query): string {
  const parts: string[] = [];
  for (const [key, value] of Object.entries(query ?? {})) {
    if (value !== undefined && value !== null && value !== "") {
      parts.push(`${encodeURIComponent(key)}=${encodeURIComponent(String(value))}`);
    }
  }
  return `${API_URL}${path}${parts.length ? `?${parts.join("&")}` : ""}`;
}

// The free Render server sleeps when idle, so the first request after a break can take about a minute.
const TIMEOUT_MS = 70000;

async function request<T>(path: string, opts: RequestOptions = {}): Promise<T> {
  const token = tokenStore.get();
  const headers: Record<string, string> = { Accept: "application/json" };
  if (token) headers.Authorization = `Bearer ${token}`;
  let body: BodyInit | undefined;
  if (opts.form) {
    body = opts.form; // fetch sets the multipart boundary itself
  } else if (opts.body !== undefined) {
    headers["Content-Type"] = "application/json";
    body = JSON.stringify(opts.body);
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);
  opts.signal?.addEventListener("abort", () => controller.abort());

  let res: Response;
  try {
    res = await fetch(buildUrl(path, opts.query), { method: opts.method ?? "GET", headers, body, signal: controller.signal });
  } catch {
    throw new ApiError("Cannot reach the server. Check your internet connection and try again.", 0);
  } finally {
    clearTimeout(timer);
  }

  const data = await res.json().catch(() => null);
  if (!res.ok) {
    // A 401 while holding a token means it expired or the account was disabled: sign out.
    if (res.status === 401 && token) {
      await tokenStore.clear();
      expiredListeners.forEach((fn) => fn());
    }
    throw new ApiError(data?.message ?? `Request failed (${res.status})`, res.status, data?.errors);
  }
  return data as T;
}

export const api = {
  get: <T>(path: string, query?: Query, signal?: AbortSignal) => request<T>(path, { query, signal }),
  post: <T>(path: string, body?: unknown) => request<T>(path, { method: "POST", body: body ?? {} }),
  patch: <T>(path: string, body: unknown) => request<T>(path, { method: "PATCH", body }),
  delete: <T>(path: string) => request<T>(path, { method: "DELETE" }),
  upload: <T>(path: string, form: FormData) => request<T>(path, { method: "POST", form }),
};

function safeName(name: string): string {
  return name.replace(/[^A-Za-z0-9._-]+/g, "_");
}

// Protected downloads: fetch with the token into the app's cache, then open the share sheet so the person
// can save it to Files / Drive, or send it to another app.
export async function downloadAndShare(path: string, fallbackName: string, query?: Query): Promise<void> {
  const token = tokenStore.get();
  const url = buildUrl(path, query);
  const headers: Record<string, string> = token ? { Authorization: `Bearer ${token}` } : {};

  if (Platform.OS === "web") {
    const res = await fetch(url, { headers });
    if (!res.ok) throw new ApiError("Download failed", res.status);
    const blob = await res.blob();
    const href = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = href;
    a.download = fallbackName;
    a.click();
    URL.revokeObjectURL(href);
    return;
  }

  const target = `${FileSystem.cacheDirectory}${safeName(fallbackName)}`;
  const result = await FileSystem.downloadAsync(url, target, { headers });
  if (result.status < 200 || result.status >= 300) {
    await FileSystem.deleteAsync(target, { idempotent: true });
    throw new ApiError(result.status === 404 ? "File not found" : "Download failed", result.status);
  }
  if (!(await Sharing.isAvailableAsync())) throw new ApiError("Sharing is not available on this device", 0);
  await Sharing.shareAsync(result.uri);
}

export function errorMessage(err: unknown): string {
  return err instanceof Error ? err.message : "Something went wrong";
}
