import { useCallback, useState } from "react";
import { ApiError } from "./api/client";
import { useToast } from "./context/ToastContext";

/** Runs an async action with busy and error state. Returns true when it succeeded. */
export function useSubmit() {
  const toast = useToast();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const run = useCallback(async (fn: () => Promise<unknown>, success?: string) => {
    setBusy(true); setError("");
    try {
      await fn();
      if (success) toast(success);
      return true;
    } catch (e) {
      setError(e instanceof ApiError ? e.message : "Something went wrong. Please try again.");
      return false;
    } finally { setBusy(false); }
  }, [toast]);
  return { run, busy, error, reset: () => setError("") };
}

/** For one-click actions that have no form: shows failures as a toast. */
export function useAction() {
  const toast = useToast();
  return useCallback(async (fn: () => Promise<unknown>, success?: string) => {
    try { await fn(); if (success) toast(success); return true; }
    catch (e) { toast(e instanceof ApiError ? e.message : "Something went wrong. Please try again.", "error"); return false; }
  }, [toast]);
}

import { useQuery } from "@tanstack/react-query";
import { api } from "./api/client";

/** Convenience wrapper for a single read-only endpoint. */
export function useApi<T>(key: unknown[], path: string, opts: { enabled?: boolean; every?: number; query?: Record<string, string | number | undefined> } = {}) {
  const qs = opts.query ? "?" + new URLSearchParams(Object.entries(opts.query).filter(([, v]) => v != null && v !== "").map(([k, v]) => [k, String(v)])).toString() : "";
  return useQuery({ queryKey: key, queryFn: () => api<T>(path + qs), enabled: opts.enabled ?? true, refetchInterval: opts.every, staleTime: 10_000 });
}

import { snapToRoads, type RoutePoint } from "./geo";

/** Road-snapped version of a recorded path (cached per path). `matched` is false when the matching service was unavailable. */
export function useSnapped(points: RoutePoint[] | undefined, enabled: boolean) {
  const pts = points ?? [];
  const key = pts.length ? `${pts.length}:${pts[0].at}:${pts[pts.length - 1].at}` : "none";
  return useQuery({ queryKey: ["snap", key], enabled: enabled && pts.length > 1, staleTime: Infinity, retry: false,
    queryFn: () => snapToRoads(pts.map((p) => [p.lat, p.lng] as [number, number])) });
}

export interface RouteResp { date: string; count: number; distanceKm: number; points: RoutePoint[] }
