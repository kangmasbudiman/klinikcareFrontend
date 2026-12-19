"use client";

import { useEffect, useRef, useState } from "react";
import { CheckCircle2, Loader2, Search, Sparkles, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import api from "@/lib/axios";

export interface LoincCode {
  id: number;
  code: string;
  display: string;
  name_id: string | null;
  category: "laboratorium" | "radiologi";
}

export interface LoincValue {
  loinc_code: string | null;
  loinc_display: string | null;
}

async function searchLoinc(q: string, category?: string) {
  const res = await api.get<{ success: boolean; data: LoincCode[] }>("/api/loinc-codes/search", {
    params: { q, category },
  });
  return res.data.data;
}

interface Props {
  /** Nama layanan yang sedang diketik, dipakai sebagai kata kunci otomatis. */
  query: string;
  category?: "laboratorium" | "radiologi";
  value: LoincValue;
  onChange: (value: LoincValue) => void;
}

/** Rekomendasi kode LOINC (standar pemeriksaan SATUSEHAT) untuk layanan lab/radiologi. */
export function LoincSuggest({ query, category, value, onChange }: Props) {
  const [keyword, setKeyword] = useState("");
  const [touched, setTouched] = useState(false);
  const [results, setResults] = useState<LoincCode[] | null>(null);
  const [loading, setLoading] = useState(false);
  const [changing, setChanging] = useState(false);
  const seq = useRef(0);

  useEffect(() => {
    if (!touched) setKeyword(query);
  }, [query, touched]);

  const active = !value.loinc_code || changing;

  useEffect(() => {
    if (!active) return;
    const id = ++seq.current;
    const timer = setTimeout(async () => {
      setLoading(true);
      try {
        // Kata kunci kosong → tampilkan daftar umum untuk kategori ini.
        const items = await searchLoinc(keyword.trim(), category);
        if (id === seq.current) setResults(items);
      } catch {
        if (id === seq.current) setResults([]);
      } finally {
        if (id === seq.current) setLoading(false);
      }
    }, 300);
    return () => clearTimeout(timer);
  }, [keyword, category, active]);

  const pick = (c: LoincCode) => {
    onChange({ loinc_code: c.code, loinc_display: c.display });
    setChanging(false);
  };

  return (
    <div className="space-y-2 rounded-2xl border border-dashed p-3">
      <div className="flex items-center justify-between gap-2">
        <p className="flex items-center gap-1.5 text-sm font-medium">
          <Sparkles className="h-3.5 w-3.5 text-brand-text" />
          Kode LOINC (SATUSEHAT)
        </p>
        {value.loinc_code && !changing && (
          <div className="flex gap-1">
            <Button type="button" size="sm" variant="ghost" onClick={() => setChanging(true)}>
              Ganti
            </Button>
            <Button
              type="button"
              size="sm"
              variant="ghost"
              className="text-destructive hover:text-destructive"
              onClick={() => onChange({ loinc_code: null, loinc_display: null })}
            >
              Hapus
            </Button>
          </div>
        )}
      </div>

      {value.loinc_code && !changing ? (
        <div className="flex items-start gap-2 rounded-xl bg-brand-soft p-2.5 text-sm text-brand-text">
          <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
          <div>
            <div className="font-medium">{value.loinc_display ?? "-"}</div>
            <div className="font-mono text-xs opacity-80">{value.loinc_code}</div>
          </div>
        </div>
      ) : (
        <>
          <div className="relative">
            <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              value={keyword}
              onChange={(e) => {
                setTouched(true);
                setKeyword(e.target.value);
              }}
              placeholder="Cari pemeriksaan, mis. gula darah puasa"
              className="pl-9 pr-9"
            />
            {loading ? (
              <Loader2 className="absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 animate-spin text-muted-foreground" />
            ) : (
              changing && (
                <button
                  type="button"
                  aria-label="Batal ganti"
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground"
                  onClick={() => setChanging(false)}
                >
                  <X className="h-4 w-4" />
                </button>
              )
            )}
          </div>

          {results && results.length === 0 && !loading ? (
            <p className="text-xs text-muted-foreground">
              Belum ada di master LOINC. Coba kata lain, atau minta admin platform mengimpor daftar LOINC Kemenkes.
            </p>
          ) : (
            results && (
              <ul className="max-h-56 space-y-1 overflow-y-auto">
                {results.map((c) => (
                  <li key={c.code}>
                    <button
                      type="button"
                      onClick={() => pick(c)}
                      className="w-full rounded-xl px-2.5 py-2 text-left text-sm transition-colors hover:bg-muted"
                    >
                      <div className="font-medium">{c.name_id ?? c.display}</div>
                      <div className="text-xs text-muted-foreground">
                        <span className="font-mono">{c.code}</span> · {c.display}
                      </div>
                    </button>
                  </li>
                ))}
              </ul>
            )
          )}
        </>
      )}
    </div>
  );
}
