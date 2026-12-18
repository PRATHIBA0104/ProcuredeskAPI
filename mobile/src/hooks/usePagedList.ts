import { useCallback, useEffect, useRef, useState } from "react";
import { api, errorMessage } from "@/lib/api";
import type { Pagination } from "@/types";

type Query = Record<string, string | number | boolean | undefined | null>;

/** A list that loads page 1 whenever the query changes, and appends further pages on loadMore(). */
export function usePagedList<T>(path: string, query: Query, limit = 15) {
  const [items, setItems] = useState<T[]>([]);
  const [pagination, setPagination] = useState<Pagination | null>(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true); // first page / refresh
  const [loadingMore, setLoadingMore] = useState(false);
  const [version, setVersion] = useState(0);
  const pageRef = useRef(1);
  const queryKey = JSON.stringify(query);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    pageRef.current = 1;
    api
      .get<{ data: T[]; pagination: Pagination }>(path, { ...query, page: 1, limit })
      .then((r) => {
        if (cancelled) return;
        setItems(r.data);
        setPagination(r.pagination);
        setError("");
      })
      .catch((err) => !cancelled && setError(errorMessage(err)))
      .finally(() => !cancelled && setLoading(false));
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [path, queryKey, limit, version]);

  const loadMore = useCallback(async () => {
    if (loadingMore || !pagination || pageRef.current >= pagination.pages) return;
    setLoadingMore(true);
    try {
      const next = pageRef.current + 1;
      const r = await api.get<{ data: T[]; pagination: Pagination }>(path, { ...JSON.parse(queryKey), page: next, limit });
      pageRef.current = next;
      setItems((cur) => [...cur, ...r.data]);
      setPagination(r.pagination);
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setLoadingMore(false);
    }
  }, [loadingMore, pagination, path, queryKey, limit]);

  const reload = useCallback(() => setVersion((v) => v + 1), []);
  return { items, pagination, error, loading, loadingMore, loadMore, reload };
}
