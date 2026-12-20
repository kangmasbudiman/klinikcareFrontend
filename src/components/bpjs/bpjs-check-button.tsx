"use client";

import { useState } from "react";
import { toast } from "sonner";
import { CheckCircle2, Loader2, Search, ShieldCheck, XCircle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { useAuth } from "@/providers/auth-provider";
import { activeModules } from "@/lib/clinic-modules";
import { getApiErrorMessage } from "@/lib/api-error";
import { bpjsService, type BpjsParticipant } from "@/services/bpjs.service";

/**
 * Tombol "Cek BPJS": cari kepesertaan di PCare dari nomor kartu / NIK.
 * Tidak tampil bila modul BPJS klinik tidak aktif.
 * `onApply` (opsional) mengisi form pasien dari data peserta.
 */
export function BpjsCheckButton({
  number,
  onApply,
  size = "sm",
}: {
  number?: string | null;
  onApply?: (p: BpjsParticipant) => void;
  size?: "sm" | "default";
}) {
  const { user } = useAuth();
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<BpjsParticipant | null>(null);

  if (!activeModules(user).includes("bpjs")) return null;

  const check = async (value: string) => {
    const digits = value.replace(/\D/g, "");
    if (digits.length !== 13 && digits.length !== 16) {
      toast.error("Masukkan nomor kartu BPJS 13 digit atau NIK 16 digit.");
      return;
    }
    setLoading(true);
    setResult(null);
    try {
      setResult(await bpjsService.checkParticipant(digits));
    } catch (error) {
      toast.error(getApiErrorMessage(error, "Gagal mengecek peserta BPJS"));
    } finally {
      setLoading(false);
    }
  };

  const openDialog = () => {
    const initial = (number ?? "").replace(/\D/g, "");
    setQuery(initial);
    setResult(null);
    setOpen(true);
    if (initial.length === 13 || initial.length === 16) check(initial);
  };

  const rows: [string, string | null | undefined][] = result
    ? [
        ["No. Kartu", result.no_kartu],
        ["NIK", result.nik],
        ["Nama", result.nama],
        ["Tanggal Lahir", result.tanggal_lahir],
        ["Jenis Peserta", result.jenis_peserta],
        ["Kelas", result.kelas],
        ["Faskes Pertama", [result.kode_provider, result.nama_provider].filter(Boolean).join(" · ") || null],
        ["No. HP", result.no_hp],
      ]
    : [];

  return (
    <>
      <Button type="button" variant="outline" size={size} onClick={openDialog}>
        <ShieldCheck className="mr-1.5 h-4 w-4" />
        Cek BPJS
      </Button>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Cek Peserta BPJS</DialogTitle>
            <DialogDescription>Data langsung dari PCare BPJS Kesehatan.</DialogDescription>
          </DialogHeader>
          <form
            className="flex items-end gap-2"
            onSubmit={(e) => {
              e.preventDefault();
              check(query);
            }}
          >
            <div className="flex-1 space-y-1">
              <Label htmlFor="bpjs-check-number">No. Kartu / NIK</Label>
              <Input
                id="bpjs-check-number"
                inputMode="numeric"
                maxLength={16}
                value={query}
                onChange={(e) => setQuery(e.target.value.replace(/\D/g, ""))}
                placeholder="13 digit kartu atau 16 digit NIK"
                autoFocus
              />
            </div>
            <Button type="submit" disabled={loading} aria-label="Cari peserta">
              {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Search className="h-4 w-4" />}
            </Button>
          </form>

          {result && (
            <div className="space-y-3">
              <div
                className={`flex items-center gap-2 rounded-lg p-3 text-sm font-medium ${
                  result.aktif
                    ? "bg-emerald-50 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300"
                    : "bg-red-50 text-red-700 dark:bg-red-950 dark:text-red-300"
                }`}
              >
                {result.aktif ? <CheckCircle2 className="h-4 w-4" /> : <XCircle className="h-4 w-4" />}
                {result.aktif ? "Peserta AKTIF" : `Peserta TIDAK AKTIF${result.keterangan_aktif ? ` — ${result.keterangan_aktif}` : ""}`}
              </div>
              <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1.5 text-sm">
                {rows.map(([label, value]) => (
                  <div key={label} className="contents">
                    <dt className="text-muted-foreground">{label}</dt>
                    <dd className="font-medium break-words">{value || "-"}</dd>
                  </div>
                ))}
              </dl>
              {result.tunggakan ? (
                <p className="text-xs text-amber-600">Tunggakan iuran: {String(result.tunggakan)}</p>
              ) : null}
            </div>
          )}

          {result && onApply && (
            <DialogFooter>
              <Button
                type="button"
                onClick={() => {
                  onApply(result);
                  setOpen(false);
                }}
              >
                Pakai data ini
              </Button>
            </DialogFooter>
          )}
        </DialogContent>
      </Dialog>
    </>
  );
}
