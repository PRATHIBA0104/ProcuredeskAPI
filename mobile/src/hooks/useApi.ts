import { useCallback, useEffect, useState } from "react";
import { api, errorMessage } from "@/lib/api";

type Query = Record<string, string | number | boolean | undefined | null>;

// Loads a GET endpoint and reloads when the path or query changes (or when reload() is called).
// The previous data stays on screen while the next request is in flight, so lists do not flash.
export function useApi<T>(path: string | null, query?: Query) {
  const key = `${path}|${JSON.stringify(query ?? {})}`;
  const [version, setVersion] = useState(0);
  const want = `${key}|${version}`;
  const [state, setState] = useState<{ key: string; data?: T; error?: string }>({ key: "" });

  useEffect(() => {
    if (path === null) return;
    let cancelled = false;
    api
      .get<T>(path, query)
      .then((data) => !cancelled && setState({ key: want, data }))
      .catch((err) => !cancelled && setState((s) => ({ key: want, data: s.data, error: errorMessage(err) })));
    return () => {
      cancelled = true;
    };
    // `want` already encodes path, query and version.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [want]);

  const reload = useCallback(() => setVersion((v) => v + 1), []);
  return {
    data: state.data,
    error: state.key === want ? state.error : undefined,
    loading: path !== null && state.key !== want,
    reload,
  };
}
