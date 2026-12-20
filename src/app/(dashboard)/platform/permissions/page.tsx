"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { toast } from "sonner";
import {
  KeyRound,
  Layers,
  Loader2,
  Pencil,
  Plus,
  Search,
  Trash2,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Checkbox } from "@/components/ui/checkbox";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import permissionService from "@/services/permission.service";
import type { Permission } from "@/types/permission";
import { ACTION_LABELS, MODULE_LABELS } from "@/types/permission";

/** Aksi yang diterima backend untuk hak akses. */
const ACTIONS = ["view", "create", "edit", "delete", "manage"] as const;
const MODULE_PATTERN = /^[a-z][a-z0-9_]*$/;

function serverMessage(error: unknown, fallback: string): string {
  const data = (
    error as {
      response?: { data?: { message?: string; errors?: Record<string, string[]> } };
    }
  )?.response?.data;
  const firstError = data?.errors ? Object.values(data.errors)[0]?.[0] : null;
  return firstError || data?.message || fallback;
}

function moduleLabel(module: string) {
  return (
    MODULE_LABELS[module] ??
    module.replace(/_/g, " ").replace(/\b\w/g, (c) => c.toUpperCase())
  );
}

type FormState = {
  module: string;
  action: string;
  display_name: string;
  description: string;
};

const EMPTY_FORM: FormState = {
  module: "",
  action: "view",
  display_name: "",
  description: "",
};

/**
 * Hak akses dipakai bersama semua klinik. Klinik hanya memilih hak akses
 * mana yang diberikan ke tiap peran; daftar hak aksesnya dikelola di sini.
 */
export default function PlatformPermissionsPage() {
  const [permissions, setPermissions] = useState<Permission[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [moduleFilter, setModuleFilter] = useState("all");

  // Tambah / edit satu hak akses
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<Permission | null>(null);
  const [form, setForm] = useState<FormState>(EMPTY_FORM);
  const [saving, setSaving] = useState(false);

  // Tambah modul (beberapa aksi sekaligus)
  const [bulkOpen, setBulkOpen] = useState(false);
  const [bulkModule, setBulkModule] = useState("");
  const [bulkLabel, setBulkLabel] = useState("");
  const [bulkActions, setBulkActions] = useState<string[]>(["view"]);

  const [deleting, setDeleting] = useState<Permission | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await permissionService.getPermissions({ per_page: 1000 });
      setPermissions(res.data);
    } catch (error) {
      toast.error(serverMessage(error, "Gagal memuat hak akses"));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const modules = useMemo(
    () => Array.from(new Set(permissions.map((p) => p.module))).sort(),
    [permissions],
  );

  const groups = useMemo(() => {
    const q = search.trim().toLowerCase();
    const filtered = permissions.filter(
      (p) =>
        (moduleFilter === "all" || p.module === moduleFilter) &&
        (!q ||
          p.name.toLowerCase().includes(q) ||
          p.display_name.toLowerCase().includes(q)),
    );
    const map = new Map<string, Permission[]>();
    for (const p of filtered) {
      map.set(p.module, [...(map.get(p.module) ?? []), p]);
    }
    return Array.from(map.entries());
  }, [permissions, search, moduleFilter]);

  const openCreate = (module = "") => {
    setEditing(null);
    setForm({ ...EMPTY_FORM, module });
    setFormOpen(true);
  };

  const openEdit = (permission: Permission) => {
    setEditing(permission);
    setForm({
      module: permission.module,
      action: permission.action,
      display_name: permission.display_name,
      description: permission.description ?? "",
    });
    setFormOpen(true);
  };

  const formModuleValid = MODULE_PATTERN.test(form.module);
  const generatedName = editing?.name ?? `${form.module}.${form.action}`;

  const submitForm = async () => {
    if (!editing && !formModuleValid) {
      toast.error("Kode modul hanya huruf kecil, angka, dan garis bawah");
      return;
    }
    if (!form.display_name.trim()) {
      toast.error("Nama tampilan wajib diisi");
      return;
    }
    setSaving(true);
    try {
      // Kode hak akses (modul.aksi) dipakai aplikasi untuk cek izin,
      // jadi tidak diubah saat edit: hanya nama tampilan & keterangan.
      const payload = {
        name: generatedName,
        module: editing?.module ?? form.module,
        action: editing?.action ?? form.action,
        display_name: form.display_name.trim(),
        description: form.description.trim() || null,
      };
      if (editing) {
        await permissionService.updatePermission(editing.id, payload);
        toast.success("Hak akses diperbarui");
      } else {
        await permissionService.createPermission(payload);
        toast.success(`Hak akses ${payload.name} ditambahkan`);
      }
      setFormOpen(false);
      await load();
    } catch (error) {
      toast.error(serverMessage(error, "Gagal menyimpan hak akses"));
    } finally {
      setSaving(false);
    }
  };

  const submitBulk = async () => {
    if (!MODULE_PATTERN.test(bulkModule)) {
      toast.error("Kode modul hanya huruf kecil, angka, dan garis bawah");
      return;
    }
    if (!bulkLabel.trim() || bulkActions.length === 0) {
      toast.error("Isi nama modul dan pilih minimal satu aksi");
      return;
    }
    setSaving(true);
    try {
      const res = await permissionService.bulkCreate({
        module: bulkModule,
        module_label: bulkLabel.trim(),
        actions: bulkActions,
      });
      toast.success(res.message || "Hak akses modul ditambahkan");
      setBulkOpen(false);
      await load();
    } catch (error) {
      toast.error(serverMessage(error, "Gagal menambah modul"));
    } finally {
      setSaving(false);
    }
  };

  const confirmDelete = async () => {
    if (!deleting) return;
    try {
      await permissionService.deletePermission(deleting.id);
      toast.success(`Hak akses ${deleting.name} dihapus`);
      await load();
    } catch (error) {
      toast.error(serverMessage(error, "Gagal menghapus hak akses"));
    } finally {
      setDeleting(null);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
        <div>
          <h1 className="text-2xl md:text-3xl font-bold">Hak Akses Pusat</h1>
          <p className="text-muted-foreground mt-1">
            Daftar hak akses yang bisa diberikan klinik ke tiap peran. Berlaku
            untuk semua klinik pelanggan.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button
            variant="outline"
            onClick={() => {
              setBulkModule("");
              setBulkLabel("");
              setBulkActions(["view"]);
              setBulkOpen(true);
            }}
          >
            <Layers className="mr-2 h-4 w-4" />
            Tambah Modul
          </Button>
          <Button onClick={() => openCreate()}>
            <Plus className="mr-2 h-4 w-4" />
            Tambah Hak Akses
          </Button>
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <Card>
          <CardContent className="flex items-center gap-4 p-5">
            <div className="rounded-xl bg-primary/10 p-3 text-primary">
              <KeyRound className="h-5 w-5" />
            </div>
            <div>
              <p className="text-sm text-muted-foreground">Total hak akses</p>
              <p className="text-2xl font-bold">{permissions.length}</p>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="flex items-center gap-4 p-5">
            <div className="rounded-xl bg-violet-500/10 p-3 text-violet-600">
              <Layers className="h-5 w-5" />
            </div>
            <div>
              <p className="text-sm text-muted-foreground">Modul</p>
              <p className="text-2xl font-bold">{modules.length}</p>
            </div>
          </CardContent>
        </Card>
      </div>

      <div className="flex flex-col gap-3 sm:flex-row">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            className="pl-9"
            placeholder="Cari kode atau nama hak akses…"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>
        <Select value={moduleFilter} onValueChange={setModuleFilter}>
          <SelectTrigger className="sm:w-56">
            <SelectValue placeholder="Semua modul" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">Semua modul</SelectItem>
            {modules.map((m) => (
              <SelectItem key={m} value={m}>
                {moduleLabel(m)}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      {loading ? (
        <div className="flex justify-center py-16">
          <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
        </div>
      ) : groups.length === 0 ? (
        <Card>
          <CardContent className="py-12 text-center text-muted-foreground">
            Tidak ada hak akses yang cocok.
          </CardContent>
        </Card>
      ) : (
        groups.map(([module, items]) => (
          <Card key={module}>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-base">
                {moduleLabel(module)}{" "}
                <span className="font-mono text-xs font-normal text-muted-foreground">
                  {module}
                </span>
              </CardTitle>
              <Button
                variant="ghost"
                size="sm"
                onClick={() => openCreate(module)}
              >
                <Plus className="mr-1 h-4 w-4" />
                Aksi
              </Button>
            </CardHeader>
            <CardContent>
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Nama</TableHead>
                    <TableHead>Kode</TableHead>
                    <TableHead>Aksi</TableHead>
                    <TableHead className="text-center">Dipakai peran</TableHead>
                    <TableHead className="w-24" />
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {items.map((p) => (
                    <TableRow key={p.id}>
                      <TableCell>
                        <div className="font-medium">{p.display_name}</div>
                        {p.description && (
                          <div className="text-xs text-muted-foreground">
                            {p.description}
                          </div>
                        )}
                      </TableCell>
                      <TableCell className="font-mono text-xs">{p.name}</TableCell>
                      <TableCell>
                        <span
                          className={`rounded-full px-2 py-0.5 text-xs font-medium ${permissionService.getActionColorClass(p.action)}`}
                        >
                          {ACTION_LABELS[p.action] ?? p.action}
                        </span>
                      </TableCell>
                      <TableCell className="text-center">
                        {p.roles_count ?? 0}
                      </TableCell>
                      <TableCell>
                        <div className="flex justify-end gap-1">
                          <Button
                            variant="ghost"
                            size="icon"
                            aria-label={`Ubah ${p.name}`}
                            onClick={() => openEdit(p)}
                          >
                            <Pencil className="h-4 w-4" />
                          </Button>
                          <Button
                            variant="ghost"
                            size="icon"
                            aria-label={`Hapus ${p.name}`}
                            className="text-destructive hover:text-destructive"
                            onClick={() => setDeleting(p)}
                          >
                            <Trash2 className="h-4 w-4" />
                          </Button>
                        </div>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </CardContent>
          </Card>
        ))
      )}

      {/* Tambah / ubah satu hak akses */}
      <Dialog open={formOpen} onOpenChange={setFormOpen}>
        <DialogContent className="max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>
              {editing ? "Ubah Hak Akses" : "Tambah Hak Akses"}
            </DialogTitle>
            <DialogDescription>
              {editing
                ? "Kode hak akses tidak bisa diubah karena dipakai aplikasi untuk memeriksa izin."
                : "Kode dibentuk otomatis dari modul dan aksi, contoh: patients.view."}
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="space-y-2">
                <Label htmlFor="perm-module">Modul</Label>
                <Input
                  id="perm-module"
                  list="permission-modules"
                  placeholder="contoh: reports"
                  value={form.module}
                  disabled={!!editing}
                  onChange={(e) =>
                    setForm({ ...form, module: e.target.value.toLowerCase() })
                  }
                />
                <datalist id="permission-modules">
                  {modules.map((m) => (
                    <option key={m} value={m}>
                      {moduleLabel(m)}
                    </option>
                  ))}
                </datalist>
              </div>
              <div className="space-y-2">
                <Label>Aksi</Label>
                <Select
                  value={form.action}
                  disabled={!!editing}
                  onValueChange={(v) => setForm({ ...form, action: v })}
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {ACTIONS.map((a) => (
                      <SelectItem key={a} value={a}>
                        {ACTION_LABELS[a]}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>
            <p className="text-sm text-muted-foreground">
              Kode:{" "}
              <span className="font-mono text-foreground">
                {form.module ? generatedName : "—"}
              </span>
            </p>
            <div className="space-y-2">
              <Label htmlFor="perm-display">Nama tampilan</Label>
              <Input
                id="perm-display"
                placeholder="contoh: Lihat Laporan"
                value={form.display_name}
                onChange={(e) =>
                  setForm({ ...form, display_name: e.target.value })
                }
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="perm-desc">Keterangan (opsional)</Label>
              <Textarea
                id="perm-desc"
                rows={2}
                value={form.description}
                onChange={(e) =>
                  setForm({ ...form, description: e.target.value })
                }
              />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setFormOpen(false)}>
              Batal
            </Button>
            <Button onClick={submitForm} disabled={saving}>
              {saving && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              Simpan
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Tambah modul baru sekaligus beberapa aksi */}
      <Dialog open={bulkOpen} onOpenChange={setBulkOpen}>
        <DialogContent className="max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Tambah Modul</DialogTitle>
            <DialogDescription>
              Buat hak akses untuk fitur baru sekaligus. Aksi yang sudah ada
              akan dilewati.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="space-y-2">
                <Label htmlFor="bulk-module">Kode modul</Label>
                <Input
                  id="bulk-module"
                  placeholder="contoh: reports"
                  value={bulkModule}
                  onChange={(e) => setBulkModule(e.target.value.toLowerCase())}
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="bulk-label">Nama modul</Label>
                <Input
                  id="bulk-label"
                  placeholder="contoh: Laporan"
                  value={bulkLabel}
                  onChange={(e) => setBulkLabel(e.target.value)}
                />
              </div>
            </div>
            <div className="space-y-2">
              <Label>Aksi</Label>
              <div className="flex flex-wrap gap-4">
                {ACTIONS.map((a) => (
                  <label key={a} className="flex items-center gap-2 text-sm">
                    <Checkbox
                      checked={bulkActions.includes(a)}
                      onCheckedChange={(checked) =>
                        setBulkActions((prev) =>
                          checked
                            ? [...prev, a]
                            : prev.filter((x) => x !== a),
                        )
                      }
                    />
                    {ACTION_LABELS[a]}
                  </label>
                ))}
              </div>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setBulkOpen(false)}>
              Batal
            </Button>
            <Button onClick={submitBulk} disabled={saving}>
              {saving && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              Buat
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <AlertDialog open={!!deleting} onOpenChange={(o) => !o && setDeleting(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Hapus hak akses?</AlertDialogTitle>
            <AlertDialogDescription>
              {deleting?.name} akan dihapus untuk semua klinik. Hak akses yang
              masih dipakai peran tidak bisa dihapus.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Batal</AlertDialogCancel>
            <AlertDialogAction
              onClick={(e) => {
                e.preventDefault();
                confirmDelete();
              }}
            >
              Hapus
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
