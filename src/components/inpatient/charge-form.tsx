"use client";

import { useEffect, useState } from "react";
import { toast } from "sonner";
import { Loader2, Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { formatCurrency } from "@/lib/utils";
import serviceService from "@/services/service.service";
import { MedicineCombobox } from "@/components/pharmacy/medicine-combobox";
import type { Medicine } from "@/types/pharmacy";
import inpatientService, { apiMessage } from "@/services/inpatient.service";
import type { ChargeType } from "@/types/inpatient";
import { useAuth } from "@/providers/auth-provider";
import { activeModules } from "@/lib/clinic-modules";

interface Option {
  id: number;
  name: string;
  price: number;
  hint?: string;
  stock?: number;
}

/** Tambah tindakan, obat, atau biaya lain ke rawat inap. */
export function ChargeForm({
  admissionId,
  chargeCount = 0,
  onSaved,
}: {
  admissionId: number;
  /** Berubah saat biaya ditambah/dihapus, agar sisa stok obat dimuat ulang. */
  chargeCount?: number;
  onSaved: () => void;
}) {
  const [type, setType] = useState<ChargeType>("service");
  const [services, setServices] = useState<Option[]>([]);
  const [medicine, setMedicine] = useState<Medicine | null>(null);
  const [itemId, setItemId] = useState("");
  const [name, setName] = useState("");
  const [qty, setQty] = useState("1");
  const [price, setPrice] = useState("");
  const [saving, setSaving] = useState(false);
  const { user } = useAuth();
  // Stok hanya dipotong bila modul farmasi aktif (sama dengan aturan backend).
  const tracksStock = activeModules(user).includes("farmasi");

  useEffect(() => {
    serviceService
      .getActiveServices()
      .then((r) =>
        setServices(
          r.data.map((s) => ({
            id: s.id,
            name: s.name,
            price: Number(s.base_price) + Number(s.doctor_fee ?? 0) + Number(s.hospital_fee ?? 0),
            hint: s.category,
          })),
        ),
      )
      .catch(() => setServices([]));
  }, []);

  const medicineOption: Option | undefined =
    medicine && String(medicine.id) === itemId
      ? {
          id: medicine.id,
          name: medicine.name,
          price: Number(medicine.selling_price ?? 0),
          hint: medicine.unit ?? undefined,
          stock: Number(medicine.current_stock ?? 0),
        }
      : undefined;
  const selected =
    type === "service"
      ? services.find((o) => String(o.id) === itemId)
      : type === "medicine"
        ? medicineOption
        : undefined;
  const showStock = type === "medicine" && tracksStock;
  const overStock = showStock && selected?.stock !== undefined && (Number(qty) || 1) > selected.stock;

  const submit = async () => {
    if (type !== "other" && !itemId) {
      toast.error(type === "service" ? "Pilih tindakan" : "Pilih obat");
      return;
    }
    if (type === "other" && !name.trim()) {
      toast.error("Isi nama biaya");
      return;
    }
    if (overStock) {
      toast.error(`Stok ${selected?.name} tinggal ${selected?.stock} ${selected?.hint ?? ""}`.trim());
      return;
    }
    setSaving(true);
    try {
      await inpatientService.addCharge(admissionId, {
        item_type: type,
        service_id: type === "service" ? Number(itemId) : undefined,
        medicine_id: type === "medicine" ? Number(itemId) : undefined,
        item_name: type === "other" ? name.trim() : undefined,
        quantity: Math.max(1, Number(qty) || 1),
        unit_price: price === "" ? undefined : Number(price),
      });
      toast.success("Biaya ditambahkan");
      setItemId("");
      setMedicine(null);
      setName("");
      setQty("1");
      setPrice("");
      onSaved();
    } catch (e) {
      toast.error(apiMessage(e, "Gagal menambah biaya"));
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="grid items-end gap-3 md:grid-cols-[150px_1fr_90px_150px_auto]">
      <div className="space-y-1">
        <Label className="text-xs">Jenis</Label>
        <Select
          value={type}
          onValueChange={(v) => {
            setType(v as ChargeType);
            setItemId("");
            setMedicine(null);
            setPrice("");
          }}
        >
          <SelectTrigger className="h-9">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="service">Tindakan</SelectItem>
            <SelectItem value="medicine">Obat / BHP</SelectItem>
            <SelectItem value="other">Lainnya</SelectItem>
          </SelectContent>
        </Select>
      </div>
      <div className="space-y-1">
        <Label className="text-xs">{type === "other" ? "Nama biaya" : type === "service" ? "Tindakan" : "Obat"}</Label>
        {type === "other" ? (
          <Input
            className="h-9"
            placeholder="mis. Oksigen, makan pendamping"
            value={name}
            onChange={(e) => setName(e.target.value)}
          />
        ) : type === "medicine" ? (
          <MedicineCombobox
            className="h-9"
            value={itemId ? Number(itemId) : null}
            placeholder="Pilih…"
            aria-label="Pilih obat"
            showPrice="selling"
            showStock={tracksStock}
            disableOutOfStock={tracksStock}
            // Muat ulang sisa stok saat biaya ditambah/dihapus.
            refreshKey={chargeCount}
            onChange={(m) => {
              setMedicine(m);
              setItemId(m ? String(m.id) : "");
            }}
          />
        ) : (
          <Select value={itemId} onValueChange={setItemId}>
            <SelectTrigger className="h-9">
              <SelectValue placeholder={services.length ? "Pilih…" : "Belum ada data"} />
            </SelectTrigger>
            <SelectContent className="max-h-72">
              {services.map((o) => (
                <SelectItem key={o.id} value={String(o.id)}>
                  {o.name} · {formatCurrency(o.price)}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        )}
      </div>
      <div className="space-y-1">
        <Label className="text-xs">Jumlah</Label>
        <Input
          className={overStock ? "h-9 border-destructive" : "h-9"}
          type="number"
          min={1}
          max={showStock ? selected?.stock : undefined}
          value={qty}
          onChange={(e) => setQty(e.target.value)}
        />
      </div>
      <div className="space-y-1">
        <Label className="text-xs">Harga satuan</Label>
        <Input
          className="h-9"
          type="number"
          min={0}
          placeholder={selected ? String(selected.price) : "0"}
          value={price}
          onChange={(e) => setPrice(e.target.value)}
        />
      </div>
      <Button className="h-9" onClick={submit} disabled={saving}>
        {saving ? <Loader2 className="mr-1 h-4 w-4 animate-spin" /> : <Plus className="mr-1 h-4 w-4" />}
        Tambah
      </Button>
    </div>
  );
}
