"use client";

import { useCallback, useEffect, useState } from "react";
import telemedicineService from "@/services/telemedicine.service";
import { TELE_REFRESH_EVENT } from "@/lib/telemedicine";
import type { TelemedicineSummary } from "@/types/telemedicine";

/**
 * Ringkasan telemedisin (lencana menu & kartu ringkasan). Diperbarui berkala
 * dan setiap ada aksi (event TELE_REFRESH_EVENT). enabled=false → tidak memanggil API.
 */
export function useTelemedicineSummary(enabled: boolean, intervalMs = 60_000) {
  const [summary, setSummary] = useState<TelemedicineSummary | null>(null);
  const [error, setError] = useState(false);

  const refresh = useCallback(async () => {
    if (!enabled) return;
    try {
      setSummary(await telemedicineService.getSummary());
      setError(false);
    } catch {
      setError(true);
    }
  }, [enabled]);

  useEffect(() => {
    if (!enabled) return;
    const first = setTimeout(refresh, 0);
    const timer = setInterval(() => {
      if (document.visibilityState === "visible") refresh();
    }, intervalMs);
    window.addEventListener(TELE_REFRESH_EVENT, refresh);
    return () => {
      clearTimeout(first);
      clearInterval(timer);
      window.removeEventListener(TELE_REFRESH_EVENT, refresh);
    };
  }, [enabled, intervalMs, refresh]);

  return { summary: enabled ? summary : null, error, refresh };
}
