"use client";

import { useEffect, useRef, useState } from "react";
import { isAxiosError } from "axios";
import { CheckCircle2, Loader2, Search, Sparkles, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import type { KfaProduct } from "@/services/satusehat.service";

export interface KfaValue {
  kfa_code: string | null;
  kfa_name: string | null;
}

interface Props {
  /** Teks yang sedang diketik (nama obat / nama generik) sebagai kata kunci otomatis. */
  query: string;
  value: KfaValue;
  onChange: (value: KfaValue) => void;
  search: (keyword: string) => Promise<KfaProduct[]>;
}

/**
 * Rekomendasi kode KFA (Kamus Farmasi & Alat Kesehatan Kemenkes) saat nama obat
 * diketik. Pencarian ke katalog KFA lewat kredensial SATUSEHAT klinik.
 */
export function KfaSuggest({ query, value, onChange, search }: Props) {
  const [keyword, setKeyword] = useState("");
  const [touched, setTouched] = useState(false);
  const [results, setResults] = useState<KfaProduct[] | null>(null);
  const [loading, setLoading] = useState(false);
  const [unavailable, setUnavailable] = useState<string | null>(null);
  const [changing, setChanging] = useState(false);
  const seq = useRef(0);

  // Ikuti nama obat yang diketik, kecuali pengguna sudah mengubah kata kunci sendiri.
  useEffect(() => {
    if (!touched) setKeyword(query);
  }, [query, touched]);

  const active = !value.kfa_code || changing;

  useEffect(() => {
    const term = keyword.trim();
    if (!active || unavailable || term.length < 3) {
      setResults(null);
      return;
    }
    const id = ++seq.current;
    const timer = setTimeout(async () => {
      setLoading(true);
      try {
        const items = await search(term);
        if (id === seq.current) setResults(items.slice(0, 6));
      } catch (error) {
        if (id !== seq.current) return;
        const status = isAxiosError(error) ? error.response?.status : undefined;
        const message = isAxiosError(error) ? error.response?.data?.message : undefined;
        if (status === 403) setUnavailable("Anda tidak punya akses ke pencarian KFA.");
        else if (status === 422 || status === 400)
          setUnavailable(
            message ||
              "Hubungkan SATUSEHAT dulu (Master Data → SATUSEHAT) untuk mendapat rekomendasi KFA.",
          );
        else setResults([]);
      } finally {
        if (id === seq.current) setLoading(false);
      }
    }, 600);
    return () => clearTimeout(timer);
  }, [keyword, active, unavailable, search]);

  const pick = (p: KfaProduct) => {
    onChange({ kfa_code: p.kfa_code, kfa_name: p.name });
    setChanging(false);
    setResults(null);
  };

  return (
    <div className="space-y-2 rounded-2xl border border-dashed p-3">
      <div className="flex items-center justify-between gap-2">
        <p className="flex items-center gap-1.5 text-sm font-medium">
          <Sparkles className="h-3.5 w-3.5 text-brand-text" />
          Kode KFA (SATUSEHAT)
        </p>
        {value.kfa_code && !changing && (
          <div className="flex gap-1">
            <Button type="button" size="sm" variant="ghost" onClick={() => setChanging(true)}>
              Ganti
            </Button>
            <Button
              type="button"
              size="sm"
              variant="ghost"
              className="text-destructive hover:text-destructive"
              onClick={() => onChange({ kfa_code: null, kfa_name: null })}
            >
              Hapus
            </Button>
          </div>
        )}
      </div>

      {value.kfa_code && !changing ? (
        <div className="flex items-start gap-2 rounded-xl bg-brand-soft p-2.5 text-sm text-brand-text">
          <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
          <div>
            <div className="font-medium">{value.kfa_name ?? "-"}</div>
            <div className="font-mono text-xs opacity-80">{value.kfa_code}</div>
          </div>
        </div>
      ) : unavailable ? (
        <p className="text-xs text-muted-foreground">{unavailable}</p>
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
              placeholder="Ketik nama obat + kekuatan, mis. paracetamol 500 mg"
              className="pl-9 pr-9"
            />
            {loading && (
              <Loader2 className="absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 animate-spin text-muted-foreground" />
            )}
            {changing && !loading && (
              <button
                type="button"
                aria-label="Batal ganti"
                className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground"
                onClick={() => setChanging(false)}
              >
                <X className="h-4 w-4" />
              </button>
            )}
          </div>

          {keyword.trim().length < 3 ? (
            <p className="text-xs text-muted-foreground">
              Rekomendasi muncul otomatis setelah nama obat diketik (minimal 3 huruf).
            </p>
          ) : results && results.length === 0 && !loading ? (
            <p className="text-xs text-muted-foreground">
              Tidak ada yang cocok. Coba nama zat aktif + kekuatan, mis. &quot;amoxicillin 500&quot;.
            </p>
          ) : (
            results && (
              <ul className="max-h-60 space-y-1 overflow-y-auto">
                {results.map((p) => (
                  <li key={p.kfa_code}>
                    <button
                      type="button"
                      onClick={() => pick(p)}
                      className="w-full rounded-xl px-2.5 py-2 text-left text-sm transition-colors hover:bg-muted"
                    >
                      <div className="font-medium">{p.name}</div>
                      <div className="text-xs text-muted-foreground">
                        <span className="font-mono">{p.kfa_code}</span>
                        {p.dosage_form && <> · {p.dosage_form}</>}
                        {p.manufacturer && <> · {p.manufacturer}</>}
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
