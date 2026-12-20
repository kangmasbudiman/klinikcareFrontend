"use client";

import * as React from "react";
import { Check, ChevronDown, Loader2, Search } from "lucide-react";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Input } from "@/components/ui/input";
import { cn, formatCurrency } from "@/lib/utils";
import { medicineService } from "@/services/pharmacy.service";
import type { Medicine } from "@/types/pharmacy";

/** Batas hasil endpoint /api/medicines/active. */
const RESULT_LIMIT = 50;
const DEBOUNCE_MS = 300;

export interface MedicineComboboxProps {
  value: number | null | undefined;
  onChange: (medicine: Medicine | null) => void;
  placeholder?: string;
  disabled?: boolean;
  /** Tampilkan opsi "Semua obat" yang mengirim null (untuk filter). */
  allowClear?: boolean;
  clearLabel?: string;
  /** Tampilkan sisa stok di tiap opsi. */
  showStock?: boolean;
  /** Bersama showStock: nonaktifkan obat dengan stok 0. */
  disableOutOfStock?: boolean;
  /** Tampilkan harga di tiap opsi. */
  showPrice?: "selling" | "purchase";
  /** Nama obat terpilih dari data yang sudah ada (mis. saat edit). */
  selectedLabel?: string;
  /**
   * Endpoint /api/medicines/active tidak menyertakan harga beli. Aktifkan ini
   * (mis. PO / penerimaan barang) agar data diambil dari daftar obat lengkap.
   */
  includePurchasePrice?: boolean;
  /** Ubah nilai ini untuk memuat ulang daftar (mis. stok berubah). */
  refreshKey?: unknown;
  className?: string;
  id?: string;
  "aria-label"?: string;
  "aria-invalid"?: boolean;
}

type Option = { kind: "clear" } | { kind: "medicine"; medicine: Medicine };

export function MedicineCombobox({
  value,
  onChange,
  placeholder = "Pilih obat",
  disabled,
  allowClear,
  clearLabel = "Semua obat",
  showStock,
  disableOutOfStock,
  showPrice,
  selectedLabel,
  includePurchasePrice,
  refreshKey,
  className,
  id,
  "aria-label": ariaLabel = "Pilih obat",
  "aria-invalid": ariaInvalid,
}: MedicineComboboxProps) {
  const listId = React.useId();
  const [open, setOpen] = React.useState(false);
  const [search, setSearch] = React.useState("");
  const [query, setQuery] = React.useState("");
  const [results, setResults] = React.useState<Medicine[]>([]);
  const [loading, setLoading] = React.useState(false);
  const [loadedKey, setLoadedKey] = React.useState<string | null>(null);
  const [selected, setSelected] = React.useState<Medicine | null>(null);
  const [highlight, setHighlight] = React.useState(0);
  const requestRef = React.useRef(0);
  const listRef = React.useRef<HTMLUListElement>(null);

  // Debounce pencarian.
  React.useEffect(() => {
    const t = setTimeout(() => setQuery(search.trim()), DEBOUNCE_MS);
    return () => clearTimeout(t);
  }, [search]);

  const hasValue = value !== null && value !== undefined && value !== 0;
  const knownLabel =
    (selected && selected.id === value ? selected.name : undefined) ??
    results.find((m) => m.id === value)?.name ??
    selectedLabel;
  // Ambil daftar saat popover dibuka, atau sekali untuk mencari nama nilai awal.
  const shouldFetch = open || (hasValue && !knownLabel && loadedKey === null);
  const fetchKey = `${query}::${String(refreshKey ?? "")}`;

  React.useEffect(() => {
    if (!shouldFetch || loadedKey === fetchKey) return;
    const reqId = ++requestRef.current;
    setLoading(true);
    const request = includePurchasePrice
      ? medicineService.getMedicines({
          status: "active",
          search: query || undefined,
          per_page: RESULT_LIMIT,
        })
      : medicineService.getActiveMedicines(query ? { search: query } : {});
    request
      .then((r) => {
        if (reqId !== requestRef.current) return;
        setResults(r.data ?? []);
        setHighlight(0);
      })
      .catch(() => {
        if (reqId === requestRef.current) setResults([]);
      })
      .finally(() => {
        if (reqId === requestRef.current) {
          setLoading(false);
          setLoadedKey(fetchKey);
        }
      });
  }, [shouldFetch, fetchKey, loadedKey, query, includePurchasePrice]);

  const isDisabled = (m: Medicine) =>
    !!showStock && !!disableOutOfStock && Number(m.current_stock ?? 0) <= 0;

  const options: Option[] = React.useMemo(
    () => [
      ...(allowClear && !query ? [{ kind: "clear" } as Option] : []),
      ...results.map((medicine) => ({ kind: "medicine", medicine }) as Option),
    ],
    [allowClear, query, results],
  );

  const pick = (opt: Option) => {
    if (opt.kind === "clear") {
      setSelected(null);
      onChange(null);
    } else {
      if (isDisabled(opt.medicine)) return;
      setSelected(opt.medicine);
      onChange(opt.medicine);
    }
    setOpen(false);
  };

  const moveHighlight = (dir: 1 | -1) => {
    if (!options.length) return;
    let next = highlight;
    for (let i = 0; i < options.length; i++) {
      next = (next + dir + options.length) % options.length;
      const o = options[next];
      if (o.kind === "clear" || !isDisabled(o.medicine)) break;
    }
    setHighlight(next);
    listRef.current
      ?.querySelector<HTMLElement>(`[data-index="${next}"]`)
      ?.scrollIntoView({ block: "nearest" });
  };

  const onKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "ArrowDown") {
      e.preventDefault();
      moveHighlight(1);
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      moveHighlight(-1);
    } else if (e.key === "Enter") {
      e.preventDefault();
      const opt = options[highlight];
      if (opt && !loading) pick(opt);
    }
  };

  const display = hasValue
    ? (knownLabel ?? (loading ? "Memuat…" : `Obat #${value}`))
    : allowClear
      ? clearLabel
      : undefined;

  const stockText = (m: Medicine) => {
    const stock = Number(m.current_stock ?? 0);
    return stock > 0 ? `stok ${stock} ${m.unit ?? "unit"}` : "stok habis";
  };

  return (
    <Popover
      modal
      open={open}
      onOpenChange={(o) => {
        setOpen(o);
        if (o) {
          setSearch("");
          setQuery("");
          setHighlight(0);
        }
      }}
    >
      <PopoverTrigger asChild>
        <button
          type="button"
          id={id}
          role="combobox"
          aria-expanded={open}
          aria-haspopup="listbox"
          aria-controls={open ? listId : undefined}
          aria-label={display ? `${ariaLabel}: ${display}` : ariaLabel}
          aria-invalid={ariaInvalid}
          disabled={disabled}
          className={cn(
            "flex h-10 w-full items-center justify-between rounded-lg border border-input bg-background px-3 py-2 text-left text-sm",
            "ring-offset-background",
            "focus:outline-none focus:ring-2 focus:ring-ring focus:ring-offset-2",
            "disabled:cursor-not-allowed disabled:opacity-50",
            "aria-[invalid=true]:border-destructive",
            className,
          )}
        >
          <span className={cn("line-clamp-1", !display && "text-muted-foreground")}>
            {display ?? placeholder}
          </span>
          <ChevronDown className="ml-2 h-4 w-4 shrink-0 opacity-50" />
        </button>
      </PopoverTrigger>
      <PopoverContent
        align="start"
        className="w-[var(--radix-popover-trigger-width)] min-w-[18rem] p-0"
        onOpenAutoFocus={(e) => {
          // Fokus ke input pencarian.
          e.preventDefault();
          (e.currentTarget as HTMLElement).querySelector("input")?.focus();
        }}
      >
        <div className="flex items-center border-b px-3">
          <Search className="mr-2 h-4 w-4 shrink-0 opacity-50" />
          <Input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            onKeyDown={onKeyDown}
            placeholder="Cari nama / kode obat…"
            aria-label="Cari obat"
            aria-controls={listId}
            aria-activedescendant={
              options[highlight] ? `${listId}-${highlight}` : undefined
            }
            className="h-10 border-0 px-0 shadow-none focus-visible:ring-0"
          />
          {loading && <Loader2 className="h-4 w-4 shrink-0 animate-spin opacity-50" />}
        </div>
        <ul
          ref={listRef}
          id={listId}
          role="listbox"
          aria-label="Daftar obat"
          className="max-h-72 overflow-y-auto p-1"
        >
          {loading && results.length === 0 ? (
            <li className="px-2 py-6 text-center text-sm text-muted-foreground">Mencari…</li>
          ) : options.length === 0 ? (
            <li className="px-2 py-6 text-center text-sm text-muted-foreground">
              Obat tidak ditemukan
            </li>
          ) : (
            options.map((opt, index) => {
              const isClear = opt.kind === "clear";
              const med = isClear ? null : opt.medicine;
              const itemDisabled = med ? isDisabled(med) : false;
              const isSelected = isClear ? !hasValue : med?.id === value;
              const stock = med ? Number(med.current_stock ?? 0) : 0;
              const price = med
                ? showPrice === "selling"
                  ? med.selling_price
                  : showPrice === "purchase"
                    ? med.purchase_price
                    : undefined
                : undefined;
              return (
                <li
                  key={isClear ? "__clear" : med!.id}
                  id={`${listId}-${index}`}
                  data-index={index}
                  role="option"
                  aria-selected={isSelected}
                  aria-disabled={itemDisabled || undefined}
                  onMouseEnter={() => !itemDisabled && setHighlight(index)}
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={() => pick(opt)}
                  className={cn(
                    "relative flex cursor-pointer select-none items-start gap-2 rounded-sm py-1.5 pl-8 pr-2 text-sm outline-none",
                    index === highlight && !itemDisabled && "bg-accent text-accent-foreground",
                    itemDisabled && "cursor-not-allowed opacity-50",
                  )}
                >
                  {isSelected && <Check className="absolute left-2 top-2 h-4 w-4" />}
                  {isClear ? (
                    <span>{clearLabel}</span>
                  ) : (
                    <div className="min-w-0">
                      <div className="truncate">{med!.name}</div>
                      <div className="text-xs text-muted-foreground">
                        {med!.code}
                        {price !== undefined && <> · {formatCurrency(Number(price ?? 0))}</>}
                        {showStock && (
                          <span className={stock > 0 ? undefined : "text-destructive"}>
                            {" "}· {stockText(med!)}
                          </span>
                        )}
                      </div>
                    </div>
                  )}
                </li>
              );
            })
          )}
        </ul>
        {!loading && results.length >= RESULT_LIMIT && (
          <p className="border-t px-3 py-2 text-xs text-muted-foreground">
            Ketik untuk mempersempit pencarian
          </p>
        )}
      </PopoverContent>
    </Popover>
  );
}
