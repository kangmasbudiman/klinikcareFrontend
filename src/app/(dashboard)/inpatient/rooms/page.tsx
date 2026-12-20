"use client";

import { useCallback, useEffect, useState } from "react";
import { toast } from "sonner";
import { BedDouble, DoorOpen, Loader2, Pencil, Plus, Trash2, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { formatCurrency } from "@/lib/utils";
import inpatientService, { apiMessage, type RoomPayload } from "@/services/inpatient.service";
import {
  BED_STATUS_LABELS,
  ROOM_CLASS_LABELS,
  type InpatientRoom,
  type RoomClass,
} from "@/types/inpatient";
import { BED_STATUS_STYLES } from "@/components/inpatient/bed-status";
import { useConfirm } from "@/providers/confirm-provider";

const EMPTY: RoomPayload & { bed_text: string } = {
  code: "",
  name: "",
  room_class: "kelas_2",
  daily_rate: 0,
  description: "",
  is_active: true,
  bed_text: "A, B",
};

export default function InpatientRoomsPage() {
  const [rooms, setRooms] = useState<InpatientRoom[]>([]);
  const [loading, setLoading] = useState(true);
  const [form, setForm] = useState<(typeof EMPTY & { id?: number }) | null>(null);
  const [saving, setSaving] = useState(false);
  const [newBed, setNewBed] = useState<Record<number, string>>({});
  const [triedSave, setTriedSave] = useState(false);
  const confirm = useConfirm();

  const closeForm = () => {
    setForm(null);
    setTriedSave(false);
  };

  const load = useCallback(async () => {
    try {
      const res = await inpatientService.getRooms(true);
      setRooms(res.data);
    } catch {
      toast.error("Gagal memuat kamar");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const save = async () => {
    if (!form) return;
    if (!form.code.trim() || !form.name.trim()) {
      setTriedSave(true);
      return;
    }
    setSaving(true);
    try {
      const payload: RoomPayload = {
        code: form.code.trim().toUpperCase(),
        name: form.name.trim(),
        room_class: form.room_class,
        daily_rate: Number(form.daily_rate) || 0,
        description: form.description || null,
        is_active: form.is_active,
      };
      if (form.id) {
        await inpatientService.updateRoom(form.id, payload);
        toast.success("Kamar diperbarui");
      } else {
        payload.bed_codes = form.bed_text
          .split(/[,\s]+/)
          .map((c) => c.trim().toUpperCase())
          .filter(Boolean);
        await inpatientService.createRoom(payload);
        toast.success("Kamar ditambahkan");
      }
      closeForm();
      load();
    } catch (e) {
      toast.error(apiMessage(e, "Gagal menyimpan kamar"));
    } finally {
      setSaving(false);
    }
  };

  const removeRoom = async (room: InpatientRoom) => {
    const ok = await confirm({
      title: `Hapus kamar ${room.name}?`,
      description: `Kamar beserta ${room.beds.length} bed di dalamnya akan dihapus permanen.`,
      confirmText: "Hapus Kamar",
      variant: "destructive",
    });
    if (!ok) return;
    try {
      await inpatientService.deleteRoom(room.id);
      toast.success("Kamar dihapus");
      load();
    } catch (e) {
      toast.error(apiMessage(e, "Gagal menghapus kamar"));
    }
  };

  // Satu aksi bed sekaligus (cegah bed dobel karena klik/Enter berulang)
  const [bedBusy, setBedBusy] = useState(false);

  const addBed = async (room: InpatientRoom) => {
    const code = (newBed[room.id] ?? "").trim();
    if (!code || bedBusy) return;
    setBedBusy(true);
    try {
      await inpatientService.addBed(room.id, code);
      setNewBed((b) => ({ ...b, [room.id]: "" }));
      await load();
    } catch (e) {
      toast.error(apiMessage(e, "Gagal menambah bed"));
    } finally {
      setBedBusy(false);
    }
  };

  const removeBed = async (room: InpatientRoom, bed: InpatientRoom["beds"][number]) => {
    if (bedBusy) return;
    const ok = await confirm({
      title: `Hapus bed ${bed.code}?`,
      description: `Bed ${bed.code} akan dihapus dari kamar ${room.name}.`,
      confirmText: "Hapus Bed",
      variant: "destructive",
    });
    if (!ok) return;
    const bedId = bed.id;
    setBedBusy(true);
    try {
      await inpatientService.deleteBed(bedId);
      await load();
    } catch (e) {
      toast.error(apiMessage(e, "Gagal menghapus bed"));
    } finally {
      setBedBusy(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
        <div className="flex items-center gap-3">
          <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-brand text-brand-foreground">
            <DoorOpen className="h-5 w-5" />
          </div>
          <div>
            <h1 className="text-2xl font-bold md:text-3xl">Kamar & Bed</h1>
            <p className="text-sm text-muted-foreground">
              Kamar rawat inap, kelas, tarif per malam, dan daftar bed.
            </p>
          </div>
        </div>
        <Button onClick={() => setForm({ ...EMPTY })}>
          <Plus className="mr-2 h-4 w-4" />
          Tambah Kamar
        </Button>
      </div>

      {loading ? (
        <div className="flex justify-center py-20">
          <Loader2 className="h-6 w-6 animate-spin text-primary" />
        </div>
      ) : rooms.length === 0 ? (
        <Card>
          <CardContent className="py-16 text-center">
            <BedDouble className="mx-auto mb-3 h-10 w-10 text-muted-foreground/50" />
            <p className="font-medium">Belum ada kamar</p>
            <p className="mt-1 text-sm text-muted-foreground">
              Tambahkan kamar pertama beserta bed-nya untuk mulai menerima pasien rawat inap.
            </p>
          </CardContent>
        </Card>
      ) : (
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {rooms.map((room) => (
            <Card key={room.id} className={room.is_active ? "" : "opacity-60"}>
              <CardContent className="space-y-4 pt-6">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <h3 className="font-semibold">{room.name}</h3>
                      <Badge variant="secondary">{room.room_class_label}</Badge>
                      {!room.is_active && <Badge variant="outline">Nonaktif</Badge>}
                    </div>
                    <p className="text-xs text-muted-foreground">
                      <span className="font-mono">{room.code}</span> ·{" "}
                      {formatCurrency(Number(room.daily_rate))} / malam
                    </p>
                  </div>
                  <div className="flex shrink-0 gap-1">
                    <Button aria-label={`Ubah ruangan ${room.name}`}
                      size="icon"
                      variant="ghost"
                      className="h-8 w-8"
                      onClick={() =>
                        setForm({
                          ...EMPTY,
                          id: room.id,
                          code: room.code,
                          name: room.name,
                          room_class: room.room_class,
                          daily_rate: Number(room.daily_rate),
                          description: room.description ?? "",
                          is_active: room.is_active,
                        })
                      }
                    >
                      <Pencil className="h-4 w-4" />
                    </Button>
                    <Button aria-label={`Hapus ruangan ${room.name}`}
                      size="icon"
                      variant="ghost"
                      className="h-8 w-8 text-destructive"
                      onClick={() => removeRoom(room)}
                    >
                      <Trash2 className="h-4 w-4" />
                    </Button>
                  </div>
                </div>

                <div className="flex flex-wrap gap-2">
                  {room.beds.map((bed) => (
                    <span
                      key={bed.id}
                      className={`group inline-flex items-center gap-1 rounded-lg border px-2.5 py-1 text-xs font-medium ${BED_STATUS_STYLES[bed.status].chip}`}
                      title={BED_STATUS_LABELS[bed.status]}
                    >
                      <BedDouble className="h-3.5 w-3.5" />
                      {bed.code}
                      {bed.status !== "occupied" && (
                        <button
                          type="button"
                          onClick={() => removeBed(room, bed)}
                          disabled={bedBusy}
                          className="ml-0.5 hidden rounded hover:text-destructive group-hover:inline"
                          aria-label={`Hapus bed ${bed.code}`}
                        >
                          <X className="h-3 w-3" />
                        </button>
                      )}
                    </span>
                  ))}
                  {room.beds.length === 0 && (
                    <span className="text-xs text-muted-foreground">Belum ada bed</span>
                  )}
                </div>

                <div className="flex gap-2">
                  <Input
                    placeholder="Kode bed baru, mis. C"
                    value={newBed[room.id] ?? ""}
                    onChange={(e) => setNewBed((b) => ({ ...b, [room.id]: e.target.value }))}
                    onKeyDown={(e) => e.key === "Enter" && addBed(room)}
                    className="h-9"
                  />
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => addBed(room)}
                    disabled={bedBusy}
                  >
                    <Plus className="mr-1 h-4 w-4" />
                    Bed
                  </Button>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      <Dialog open={!!form} onOpenChange={(o) => !o && closeForm()}>
        <DialogContent className="max-w-lg max-h-[90vh] overflow-y-auto">
          {form && (
            <>
              <DialogHeader>
                <DialogTitle>{form.id ? "Ubah Kamar" : "Tambah Kamar"}</DialogTitle>
                <DialogDescription>
                  Tarif per malam dipakai untuk menghitung tagihan rawat inap.
                </DialogDescription>
              </DialogHeader>
              <div className="grid gap-4">
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                  <div className="space-y-1.5">
                    <Label>
                      Kode <span className="text-destructive">*</span>
                    </Label>
                    <Input
                      value={form.code}
                      placeholder="VIP1"
                      aria-invalid={(triedSave && !form.code.trim()) || undefined}
                      onChange={(e) => setForm({ ...form, code: e.target.value })}
                    />
                    {triedSave && !form.code.trim() && (
                      <p className="text-xs text-destructive">Kode wajib diisi</p>
                    )}
                  </div>
                  <div className="space-y-1.5 sm:col-span-2">
                    <Label>
                      Nama kamar <span className="text-destructive">*</span>
                    </Label>
                    <Input
                      value={form.name}
                      placeholder="Melati"
                      aria-invalid={(triedSave && !form.name.trim()) || undefined}
                      onChange={(e) => setForm({ ...form, name: e.target.value })}
                    />
                    {triedSave && !form.name.trim() && (
                      <p className="text-xs text-destructive">Nama kamar wajib diisi</p>
                    )}
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div className="space-y-1.5">
                    <Label>Kelas</Label>
                    <Select
                      value={form.room_class}
                      onValueChange={(v) => setForm({ ...form, room_class: v as RoomClass })}
                    >
                      <SelectTrigger>
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        {Object.entries(ROOM_CLASS_LABELS).map(([v, l]) => (
                          <SelectItem key={v} value={v}>
                            {l}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                  <div className="space-y-1.5">
                    <Label>Tarif per malam (Rp)</Label>
                    <Input
                      type="number"
                      min={0}
                      value={form.daily_rate}
                      onChange={(e) => setForm({ ...form, daily_rate: Number(e.target.value) })}
                    />
                  </div>
                </div>
                {!form.id && (
                  <div className="space-y-1.5">
                    <Label>Kode bed</Label>
                    <Input
                      value={form.bed_text}
                      placeholder="A, B, C"
                      onChange={(e) => setForm({ ...form, bed_text: e.target.value })}
                    />
                    <p className="text-xs text-muted-foreground">
                      Pisahkan dengan koma. Bed bisa ditambah atau dihapus nanti.
                    </p>
                  </div>
                )}
                <div className="space-y-1.5">
                  <Label>Keterangan (opsional)</Label>
                  <Textarea
                    rows={2}
                    value={form.description ?? ""}
                    onChange={(e) => setForm({ ...form, description: e.target.value })}
                  />
                </div>
                {form.id && (
                  <div className="flex items-center justify-between rounded-lg border p-3">
                    <div>
                      <p className="text-sm font-medium">Kamar aktif</p>
                      <p className="text-xs text-muted-foreground">
                        Kamar nonaktif tidak bisa dipilih untuk pasien baru.
                      </p>
                    </div>
                    <Switch
                      checked={form.is_active}
                      onCheckedChange={(v) => setForm({ ...form, is_active: v })}
                    />
                  </div>
                )}
              </div>
              <DialogFooter>
                <Button variant="outline" onClick={closeForm}>
                  Batal
                </Button>
                <Button onClick={save} disabled={saving}>
                  {saving && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                  Simpan
                </Button>
              </DialogFooter>
            </>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
