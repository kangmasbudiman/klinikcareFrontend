"use client";

import { useEffect, useRef, useState } from "react";
import { Eraser, Loader2, Save, Upload } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { apiMessage } from "@/services/inpatient.service";
import resumeService, { type DoctorSignature } from "@/services/resume.service";

const WIDTH = 600;
const HEIGHT = 220;

/** Buat/ubah tanda tangan dokter: gambar di layar atau unggah foto, SIP, dan PIN. */
export function SignatureForm({
  signature,
  onSaved,
  onCancel,
}: {
  signature: DoctorSignature | null;
  onSaved: (s: DoctorSignature) => void;
  onCancel?: () => void;
}) {
  const isNew = !signature?.configured;
  const canvas = useRef<HTMLCanvasElement>(null);
  const file = useRef<HTMLInputElement>(null);
  const drawing = useRef(false);
  const [drawn, setDrawn] = useState(false);
  const [editImage, setEditImage] = useState(isNew);
  const [sip, setSip] = useState(signature?.sip_number ?? "");
  const [pin, setPin] = useState("");
  const [pin2, setPin2] = useState("");
  const [password, setPassword] = useState("");
  const [saving, setSaving] = useState(false);

  const clear = () => {
    const ctx = canvas.current?.getContext("2d");
    if (!ctx) return;
    ctx.fillStyle = "#fff";
    ctx.fillRect(0, 0, WIDTH, HEIGHT);
    setDrawn(false);
  };

  useEffect(() => {
    if (editImage) clear();
  }, [editImage]);

  const point = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const box = e.currentTarget.getBoundingClientRect();
    return [((e.clientX - box.left) * WIDTH) / box.width, ((e.clientY - box.top) * HEIGHT) / box.height] as const;
  };

  const start = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const ctx = e.currentTarget.getContext("2d");
    if (!ctx) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    drawing.current = true;
    ctx.strokeStyle = "#172554";
    ctx.lineWidth = 4;
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    ctx.beginPath();
    ctx.moveTo(...point(e));
  };

  const move = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!drawing.current) return;
    const ctx = e.currentTarget.getContext("2d");
    ctx?.lineTo(...point(e));
    ctx?.stroke();
    setDrawn(true);
  };

  const upload = async (f: File | undefined) => {
    if (!f) return;
    try {
      const img = await createImageBitmap(f);
      clear();
      const scale = Math.min(WIDTH / img.width, HEIGHT / img.height);
      const w = img.width * scale;
      const h = img.height * scale;
      canvas.current?.getContext("2d")?.drawImage(img, (WIDTH - w) / 2, (HEIGHT - h) / 2, w, h);
      setDrawn(true);
    } catch {
      toast.error("Gambar tidak bisa dibaca. Pakai foto JPG atau PNG.");
    }
  };

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    if (editImage && !drawn) return toast.error("Buat tanda tangan terlebih dahulu");
    if (!sip.trim()) return toast.error("Nomor SIP wajib diisi");
    if ((isNew || pin) && !/^\d{6}$/.test(pin)) return toast.error("PIN harus 6 angka");
    if (pin !== pin2) return toast.error("Ulangi PIN belum sama");
    if (!password) return toast.error("Masukkan password akun Anda");
    setSaving(true);
    try {
      const saved = await resumeService.saveSignature({
        sip_number: sip.trim(),
        image: editImage ? canvas.current?.toDataURL("image/jpeg", 0.85) : undefined,
        pin: pin || undefined,
        password,
      });
      toast.success("Tanda tangan disimpan");
      setPin("");
      setPin2("");
      setPassword("");
      setEditImage(false);
      onSaved(saved);
    } catch (err) {
      toast.error(apiMessage(err, "Gagal menyimpan tanda tangan"));
    } finally {
      setSaving(false);
    }
  };

  return (
    <form onSubmit={save} className="space-y-4" autoComplete="off">
      <div className="space-y-2">
        <Label>Tanda tangan</Label>
        {editImage ? (
          <>
            <canvas
              ref={canvas}
              width={WIDTH}
              height={HEIGHT}
              aria-label="Area tanda tangan"
              className="w-full touch-none rounded-xl border-2 border-dashed bg-white"
              onPointerDown={start}
              onPointerMove={move}
              onPointerUp={() => (drawing.current = false)}
              onPointerCancel={() => (drawing.current = false)}
            />
            <div className="flex flex-wrap items-center gap-2">
              <Button type="button" size="sm" variant="outline" onClick={clear}>
                <Eraser className="mr-1.5 h-4 w-4" />
                Hapus
              </Button>
              <Button type="button" size="sm" variant="outline" onClick={() => file.current?.click()}>
                <Upload className="mr-1.5 h-4 w-4" />
                Unggah foto
              </Button>
              <span className="text-xs text-muted-foreground">Gambar dengan mouse, jari, atau stylus.</span>
              <input
                ref={file}
                type="file"
                accept="image/png,image/jpeg"
                className="hidden"
                onChange={(e) => {
                  upload(e.target.files?.[0]);
                  e.target.value = "";
                }}
              />
            </div>
          </>
        ) : (
          <div className="flex items-center gap-3">
            {signature?.image && (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={signature.image} alt="Tanda tangan saat ini" className="h-20 rounded-lg border bg-white" />
            )}
            <Button type="button" size="sm" variant="outline" onClick={() => setEditImage(true)}>
              Ganti tanda tangan
            </Button>
          </div>
        )}
      </div>

      <div className="space-y-2">
        <Label htmlFor="sip">Nomor SIP</Label>
        <Input id="sip" value={sip} maxLength={80} onChange={(e) => setSip(e.target.value)} placeholder="Tercantum di resume medis" />
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <div className="space-y-2">
          <Label htmlFor="sig-pin">{isNew ? "Buat PIN (6 angka)" : "PIN baru (opsional)"}</Label>
          <Input
            id="sig-pin"
            type="password"
            inputMode="numeric"
            autoComplete="new-password"
            maxLength={6}
            value={pin}
            onChange={(e) => setPin(e.target.value.replace(/\D/g, ""))}
          />
        </div>
        <div className="space-y-2">
          <Label htmlFor="sig-pin2">Ulangi PIN</Label>
          <Input
            id="sig-pin2"
            type="password"
            inputMode="numeric"
            autoComplete="new-password"
            maxLength={6}
            value={pin2}
            onChange={(e) => setPin2(e.target.value.replace(/\D/g, ""))}
          />
        </div>
      </div>
      <p className="-mt-2 text-xs text-muted-foreground">PIN diminta setiap kali menandatangani. Jangan berikan ke orang lain.</p>

      <div className="space-y-2">
        <Label htmlFor="sig-password">Password akun</Label>
        <Input
          id="sig-password"
          type="password"
          autoComplete="current-password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          placeholder="Untuk memastikan ini Anda"
        />
      </div>

      <div className="flex justify-end gap-2">
        {onCancel && (
          <Button type="button" variant="ghost" onClick={onCancel}>
            Kembali
          </Button>
        )}
        <Button type="submit" disabled={saving}>
          {saving ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Save className="mr-2 h-4 w-4" />}
          Simpan Tanda Tangan
        </Button>
      </div>
    </form>
  );
}
