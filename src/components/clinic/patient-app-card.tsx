"use client";

import { useEffect, useState } from "react";
import QRCode from "qrcode";
import { toast } from "sonner";
import { Copy, Printer, Smartphone } from "lucide-react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { Label } from "@/components/ui/label";
import clinicSettingService from "@/services/clinic-setting.service";
import { getApiErrorMessage } from "@/lib/api-error";

/** Tautan publik yang dibuka QR klinik; aplikasi pasien membaca kodenya dari sini. */
export function clinicPublicUrl(code: string): string {
  const origin = typeof window !== "undefined" ? window.location.origin : "https://myclinexa.web.id";
  return `${origin}/klinik/${encodeURIComponent(code)}`;
}

const escapeHtml = (s: string) =>
  s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);

function printPoster(opts: { name: string; code: string; address?: string | null; qr: string }) {
  const w = window.open("", "_blank", "width=600,height=800");
  if (!w) {
    toast.error("Pop-up diblokir browser. Izinkan pop-up untuk mencetak.");
    return;
  }
  w.document.write(`<!doctype html><html><head><title>QR ${escapeHtml(opts.code)}</title>
<style>
  @page { size: A5 portrait; margin: 12mm; }
  * { box-sizing: border-box; }
  body { font-family: -apple-system, "Segoe UI", Roboto, sans-serif; color: #0f172a; margin: 0; text-align: center; }
  .wrap { border: 2px solid #2563eb; border-radius: 16px; padding: 22px 18px; }
  h1 { font-size: 20px; margin: 0 0 4px; }
  .addr { font-size: 11px; color: #475569; margin: 0 0 14px; }
  .lead { font-size: 15px; font-weight: 600; margin: 0 0 10px; color: #1d4ed8; }
  img { width: 62mm; height: 62mm; }
  .code { font-size: 12px; color: #475569; margin-top: 6px; }
  .code b { display: block; font-size: 26px; letter-spacing: 3px; color: #0f172a; }
  ol { text-align: left; font-size: 12px; line-height: 1.6; margin: 16px auto 0; max-width: 92mm; padding-left: 18px; }
  .foot { margin-top: 14px; font-size: 10px; color: #64748b; }
</style></head><body>
<div class="wrap">
  <h1>${escapeHtml(opts.name)}</h1>
  ${opts.address ? `<p class="addr">${escapeHtml(opts.address)}</p>` : ""}
  <p class="lead">Ambil antrean &amp; konsultasi dari HP Anda</p>
  <img src="${opts.qr}" alt="QR kode klinik" />
  <div class="code">Kode klinik<b>${escapeHtml(opts.code)}</b></div>
  <ol>
    <li>Pasang aplikasi <b>Clinexa</b> di HP Anda.</li>
    <li>Di layar <b>Pilih Klinik</b>, ketuk <b>Scan QR</b> lalu arahkan ke kode ini.</li>
    <li>Atau cari nama klinik / ketik kode di atas.</li>
  </ol>
  <div class="foot">Clinexa · Bicara. Catat. Sembuhkan.</div>
</div>
<script>window.onload = () => { window.print(); };</script>
</body></html>`);
  w.document.close();
}

interface Props {
  code: string;
  name: string;
  address?: string | null;
  listed: boolean;
  onListedChange?: (listed: boolean) => void;
}

export function PatientAppCard({ code, name, address, listed, onListedChange }: Props) {
  const [qr, setQr] = useState<string | null>(null);
  const [value, setValue] = useState(listed);
  const [saving, setSaving] = useState(false);

  useEffect(() => setValue(listed), [listed]);

  useEffect(() => {
    QRCode.toDataURL(clinicPublicUrl(code), { width: 480, margin: 1, errorCorrectionLevel: "M" })
      .then(setQr)
      .catch(() => setQr(null));
  }, [code]);

  const toggle = async (next: boolean) => {
    setValue(next);
    setSaving(true);
    try {
      await clinicSettingService.updateSettings({ name, listed_in_app: next });
      onListedChange?.(next);
      toast.success(next ? "Klinik tampil di pencarian aplikasi pasien" : "Klinik disembunyikan dari pencarian");
    } catch (e) {
      setValue(!next);
      toast.error("Gagal menyimpan", { description: getApiErrorMessage(e) });
    } finally {
      setSaving(false);
    }
  };

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(code);
      toast.success("Kode klinik disalin");
    } catch {
      toast.error("Tidak bisa menyalin");
    }
  };

  return (
    <Card>
      <CardHeader>
        <div className="flex items-center gap-2">
          <div className="rounded-lg bg-primary/10 p-2">
            <Smartphone className="h-5 w-5 text-primary" />
          </div>
          <div>
            <CardTitle className="text-lg">Aplikasi Pasien</CardTitle>
            <CardDescription>Cara pasien menemukan klinik Anda di aplikasi Clinexa</CardDescription>
          </div>
        </div>
      </CardHeader>
      <CardContent>
        <div className="flex flex-col gap-6 sm:flex-row sm:items-center">
          <div className="mx-auto flex h-36 w-36 shrink-0 items-center justify-center rounded-xl border bg-white p-2 sm:mx-0">
            {qr ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={qr} alt={`QR klinik ${code}`} className="h-full w-full" />
            ) : (
              <div className="h-full w-full animate-pulse rounded bg-muted" />
            )}
          </div>
          <div className="flex-1 space-y-4">
            <div>
              <div className="text-xs text-muted-foreground">Kode klinik</div>
              <div className="flex items-center gap-2">
                <span className="font-mono text-2xl font-bold tracking-widest">{code}</span>
                <Button type="button" variant="ghost" size="icon" className="h-8 w-8" onClick={copy} aria-label="Salin kode klinik">
                  <Copy className="h-4 w-4" />
                </Button>
              </div>
            </div>
            <div className="flex items-start justify-between gap-4 rounded-lg border p-3">
              <div>
                <Label htmlFor="listed_in_app" className="font-medium">Tampilkan di pencarian aplikasi pasien</Label>
                <p className="text-xs text-muted-foreground">
                  {value
                    ? "Pasien bisa menemukan klinik lewat nama atau kota."
                    : "Tersembunyi — pasien hanya bisa masuk lewat kode atau scan QR."}
                </p>
              </div>
              <Switch id="listed_in_app" checked={value} disabled={saving} onCheckedChange={toggle} />
            </div>
            <Button
              type="button"
              variant="outline"
              disabled={!qr}
              onClick={() => qr && printPoster({ name, code, address, qr })}
            >
              <Printer className="mr-2 h-4 w-4" />
              Cetak QR untuk meja pendaftaran
            </Button>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}
