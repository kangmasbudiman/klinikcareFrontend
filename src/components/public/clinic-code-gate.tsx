"use client";

import { useEffect, useState } from "react";
import { usePathname } from "next/navigation";
import { Building2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { getClinicCode, setClinicCode } from "@/lib/clinic-code";

/** Halaman pemasaran Clinexa sendiri: tidak terikat ke klinik mana pun. */
const OPEN_PATHS = ["/landing", "/logo-preview"];

/**
 * Halaman publik milik klinik (kiosk, layar antrian) butuh kode klinik.
 * Bila belum ada di URL (?clinic=KODE) atau perangkat, minta sekali.
 */
export function ClinicCodeGate({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const open = OPEN_PATHS.some((p) => pathname === p || pathname.startsWith(`${p}/`));
  if (open) return <>{children}</>;
  return <ClinicCodePrompt>{children}</ClinicCodePrompt>;
}

function ClinicCodePrompt({ children }: { children: React.ReactNode }) {
  const [code, setCode] = useState<string | null | undefined>(undefined);
  const [input, setInput] = useState("");
  const [invalid, setInvalid] = useState(false);

  useEffect(() => {
    setCode(getClinicCode());
    const onInvalid = () => {
      setInvalid(true);
      setCode(null);
    };
    window.addEventListener("clinic-code-invalid", onInvalid);
    return () => window.removeEventListener("clinic-code-invalid", onInvalid);
  }, []);

  if (code === undefined) return null; // menunggu baca localStorage
  if (code) return <>{children}</>;

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!input.trim()) return;
    setClinicCode(input);
    // Muat ulang tanpa ?clinic= lama di URL
    window.location.href = window.location.pathname;
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-muted/30 p-6">
      <form onSubmit={submit} className="w-full max-w-sm space-y-4 rounded-2xl border bg-background p-6 shadow-sm">
        <div className="flex items-center gap-3">
          <div className="rounded-xl bg-primary/10 p-2 text-primary">
            <Building2 className="h-6 w-6" />
          </div>
          <div>
            <h1 className="text-lg font-semibold">Kode Klinik</h1>
            <p className="text-sm text-muted-foreground">Perangkat ini dipakai untuk klinik mana?</p>
          </div>
        </div>
        {invalid && (
          <p className="text-sm text-destructive">Kode klinik tidak ditemukan. Periksa lagi.</p>
        )}
        <Input
          autoFocus
          placeholder="contoh: KLINIK1"
          value={input}
          onChange={(e) => setInput(e.target.value.toUpperCase())}
        />
        <Button type="submit" className="w-full">
          Simpan
        </Button>
        <p className="text-xs text-muted-foreground">
          Tersimpan di perangkat ini. Bisa juga lewat alamat, misalnya /kiosk?clinic=KLINIK1.
        </p>
      </form>
    </div>
  );
}
