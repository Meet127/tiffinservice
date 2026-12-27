"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { ApiError, apiDelete, apiGet, apiPatch, apiPost, type QueryParams } from "@/lib/api/client";
import type { ApiUser, NotificationListResponse, NotificationRecord } from "@/lib/api/types";

export function useApiData<T>(url: string | null, query?: QueryParams) {
  const [data, setData] = useState<T | null>(null);
  const [error, setError] = useState<ApiError | null>(null);
  const [loading, setLoading] = useState<boolean>(Boolean(url));
  const [version, setVersion] = useState(0);
  const queryKey = query ? JSON.stringify(query) : "";

  const refetch = useCallback(() => {
    setVersion((v) => v + 1);
  }, []);

  useEffect(() => {
    if (!url) return;

    const controller = new AbortController();
    let active = true;

    async function load() {
      setLoading(true);
      setError(null);
      try {
        const parsedQuery = queryKey ? (JSON.parse(queryKey) as QueryParams) : undefined;
        const result = await apiGet<T>(url!, { query: parsedQuery, signal: controller.signal });
        if (active) setData(result);
      } catch (err) {
        if (!active) return;
        if (err instanceof DOMException && err.name === "AbortError") return;
        setError(err instanceof ApiError ? err : new ApiError(0, "Failed to load data"));
      } finally {
        if (active) setLoading(false);
      }
    }

    load();
    return () => {
      active = false;
      controller.abort();
    };
  }, [url, queryKey, version]);

  return { data, error, loading: url ? loading : false, refetch, setData };
}

export function useSessionUser() {
  const [user, setUser] = useState<ApiUser | null>(null);
  const [loading, setLoading] = useState(true);
  const fetchedRef = useRef(false);

  const refetch = useCallback(async () => {
    setLoading(true);
    try {
      const res = await apiGet<{ user: ApiUser }>("/api/auth/me");
      setUser(res.user);
    } catch {
      setUser(null);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (fetchedRef.current) return;
    fetchedRef.current = true;
    refetch();
  }, [refetch]);

  const logout = useCallback(async (role: "customer" | "provider" | "admin") => {
    try {
      await apiPost(`/api/auth/${role}/logout`);
    } finally {
      setUser(null);
    }
  }, []);

  return { user, loading, refetch, logout };
}

export function useNotificationsApi(
  role: "customer" | "provider" | "admin",
  options?: { unreadOnly?: boolean; type?: string; page?: number; pageSize?: number }
) {
  const base = `/api/${role}/notifications`;
  const query: QueryParams = {
    page: options?.page ?? 1,
    pageSize: options?.pageSize ?? 25,
    unread: options?.unreadOnly ? "true" : undefined,
    type: options?.type || undefined,
  };

  const { data, error, loading, refetch, setData } = useApiData<NotificationListResponse>(base, query);

  const markRead = useCallback(
    async (id: string) => {
      const updated = await apiPatch<NotificationRecord>(`${base}/${id}/read`);
      setData((prev) => {
        if (!prev) return prev;
        const wasUnread = prev.data.some((item) => item.id === id && !item.readAt);
        return {
          ...prev,
          unreadCount: wasUnread ? Math.max(0, prev.unreadCount - 1) : prev.unreadCount,
          data: prev.data.map((item) => (item.id === id ? updated : item)),
        };
      });
      return updated;
    },
    [base, setData]
  );

  const markAllRead = useCallback(async () => {
    const res = await apiPost<{ ok: boolean; updatedCount: number }>(`${base}/read-all`);
    setData((prev) => {
      if (!prev) return prev;
      const now = new Date().toISOString();
      return {
        ...prev,
        unreadCount: 0,
        data: prev.data.map((item) => (item.readAt ? item : { ...item, readAt: now })),
      };
    });
    return res;
  }, [base, setData]);

  const remove = useCallback(
    async (id: string) => {
      await apiDelete<{ ok: boolean }>(`${base}/${id}`);
      setData((prev) => {
        if (!prev) return prev;
        const target = prev.data.find((item) => item.id === id);
        return {
          ...prev,
          unreadCount: target && !target.readAt ? Math.max(0, prev.unreadCount - 1) : prev.unreadCount,
          data: prev.data.filter((item) => item.id !== id),
        };
      });
    },
    [base, setData]
  );

  return {
    notifications: data?.data ?? [],
    unreadCount: data?.unreadCount ?? 0,
    pagination: data?.pagination ?? null,
    loading,
    error,
    refetch,
    markRead,
    markAllRead,
    remove,
  };
}
