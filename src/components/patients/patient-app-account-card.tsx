"use client";

import { useCallback, useEffect, useState } from "react";
import { isAxiosError } from "axios";
import {
  CheckCircle,
  Copy,
  KeyRound,
  Loader2,
  Power,
  RotateCcw,
  Smartphone,
  Wand2,
  XCircle,
} from "lucide-react";
import { toast } from "sonner";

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
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Skeleton } from "@/components/ui/skeleton";

import patientService, {
  type PatientAppAccount,
} from "@/services/patient.service";
import { formatDate } from "@/lib/utils";

interface Props {
  patientId: number;
  defaultEmail?: string | null;
}

/** Readable random password without look-alike characters. */
function generatePassword(length = 10): string {
  const chars = "ABCDEFGHJKMNPQRSTUVWXYZabcdefghjkmnpqrstuvwxyz23456789";
  const values = new Uint32Array(length);
  crypto.getRandomValues(values);
  return Array.from(values, (v) => chars[v % chars.length]).join("");
}

function apiErrorMessage(error: unknown, fallback: string): string {
  if (isAxiosError(error)) {
    const data = error.response?.data as
      | { message?: string; errors?: Record<string, string[]> }
      | undefined;
    const firstFieldError = data?.errors && Object.values(data.errors)[0]?.[0];
    return firstFieldError || data?.message || fallback;
  }
  return fallback;
}

/**
 * Lets clinic staff see whether a patient can sign in to the Clinexa
 * patient app, create that account for them, reset its password, or
 * switch it off.
 */
export function PatientAppAccountCard({ patientId, defaultEmail }: Props) {
  const [account, setAccount] = useState<PatientAppAccount | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [forbidden, setForbidden] = useState(false);

  const [showForm, setShowForm] = useState(false);
  const [email, setEmail] = useState(defaultEmail ?? "");
  const [password, setPassword] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [createdPassword, setCreatedPassword] = useState<string | null>(null);
  const [confirmAction, setConfirmAction] = useState<
    "reset" | "deactivate" | null
  >(null);
  const [isActing, setIsActing] = useState(false);

  const load = useCallback(async () => {
    setIsLoading(true);
    try {
      const res = await patientService.getAppAccount(patientId);
      setAccount(res.data);
    } catch (error) {
      if (isAxiosError(error) && error.response?.status === 403) {
        setForbidden(true);
      } else {
        toast.error("Gagal memuat status akun aplikasi");
      }
    } finally {
      setIsLoading(false);
    }
  }, [patientId]);

  useEffect(() => {
    load();
  }, [load]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (password.length < 8) {
      toast.error("Password minimal 8 karakter");
      return;
    }
    setIsSubmitting(true);
    try {
      const res = await patientService.createAppAccount(patientId, {
        email: email.trim(),
        password,
      });
      toast.success(res.message || "Akun aplikasi berhasil dibuat");
      setCreatedPassword(password);
      setShowForm(false);
      setPassword("");
      await load();
    } catch (error) {
      toast.error(apiErrorMessage(error, "Gagal membuat akun aplikasi"));
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleResetPassword = async () => {
    const newPassword = generatePassword();
    setIsActing(true);
    try {
      const res = await patientService.resetAppAccountPassword(
        patientId,
        newPassword,
      );
      toast.success(res.message || "Password berhasil direset");
      setCreatedPassword(newPassword);
    } catch (error) {
      toast.error(apiErrorMessage(error, "Gagal mereset password"));
    } finally {
      setIsActing(false);
      setConfirmAction(null);
    }
  };

  const handleSetStatus = async (isActive: boolean) => {
    setIsActing(true);
    try {
      const res = await patientService.setAppAccountStatus(patientId, isActive);
      toast.success(res.message);
      setAccount(res.data);
      if (!isActive) setCreatedPassword(null);
    } catch (error) {
      toast.error(apiErrorMessage(error, "Gagal mengubah status akun"));
    } finally {
      setIsActing(false);
      setConfirmAction(null);
    }
  };

  const copyCredentials = async () => {
    if (!account?.email || !createdPassword) return;
    await navigator.clipboard.writeText(
      `Email: ${account.email}\nPassword: ${createdPassword}`,
    );
    toast.success("Email & password disalin");
  };

  // Roles without access to this feature simply don't see the card.
  if (forbidden) return null;

  return (
    <Card>
      <CardHeader className="pb-3">
        <CardTitle className="flex items-center gap-2 text-base">
          <Smartphone className="h-4 w-4 text-primary" />
          Akun Aplikasi Pasien
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-3">
        {isLoading ? (
          <Skeleton className="h-16 w-full" />
        ) : account?.has_account ? (
          <>
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0">
                <p className="text-xs text-muted-foreground">Email login</p>
                <p className="text-sm font-medium truncate">{account.email}</p>
                {account.created_at && (
                  <p className="text-xs text-muted-foreground mt-1">
                    Dibuat {formatDate(account.created_at)}
                  </p>
                )}
              </div>
              {account.is_active ? (
                <Badge className="bg-green-100 text-green-700 hover:bg-green-100">
                  <CheckCircle className="h-3 w-3 mr-1" />
                  Aktif
                </Badge>
              ) : (
                <Badge variant="secondary">
                  <XCircle className="h-3 w-3 mr-1" />
                  Nonaktif
                </Badge>
              )}
            </div>

            {createdPassword && (
              <div className="rounded-lg border border-amber-200 bg-amber-50 p-3 text-sm dark:border-amber-900 dark:bg-amber-950/40">
                <p className="font-medium">Berikan data login ini ke pasien</p>
                <p className="mt-1 font-mono text-xs break-all">
                  Password: {createdPassword}
                </p>
                <p className="mt-1 text-xs text-muted-foreground">
                  Password hanya ditampilkan sekali. Pasien bisa menggantinya
                  di aplikasi.
                </p>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  className="mt-2 w-full"
                  onClick={copyCredentials}
                >
                  <Copy className="h-3.5 w-3.5 mr-1" />
                  Salin email & password
                </Button>
              </div>
            )}

            <div className="flex flex-wrap gap-2">
              {account.is_active && (
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  className="flex-1 basis-32"
                  disabled={isActing}
                  onClick={() => setConfirmAction("reset")}
                >
                  <RotateCcw className="h-3.5 w-3.5 mr-1" />
                  Atur Ulang Password
                </Button>
              )}
              <Button
                type="button"
                size="sm"
                variant="outline"
                className={
                  account.is_active
                    ? "flex-1 basis-32 text-destructive hover:text-destructive"
                    : "flex-1 basis-32"
                }
                disabled={isActing}
                onClick={() =>
                  account.is_active
                    ? setConfirmAction("deactivate")
                    : handleSetStatus(true)
                }
              >
                {isActing && !confirmAction ? (
                  <Loader2 className="h-3.5 w-3.5 mr-1 animate-spin" />
                ) : (
                  <Power className="h-3.5 w-3.5 mr-1" />
                )}
                {account.is_active ? "Nonaktifkan" : "Aktifkan Kembali"}
              </Button>
            </div>
          </>
        ) : showForm ? (
          <form onSubmit={handleSubmit} className="space-y-3">
            <div className="space-y-1.5">
              <Label htmlFor="app-email">Email</Label>
              <Input
                id="app-email"
                type="email"
                required
                autoComplete="off"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="email@pasien.com"
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="app-password">Password awal</Label>
              <div className="flex gap-2">
                <Input
                  id="app-password"
                  type="text"
                  required
                  minLength={8}
                  autoComplete="new-password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Minimal 8 karakter"
                  className="font-mono"
                />
                <Button aria-label="Buat password acak"
                  type="button"
                  variant="outline"
                  size="icon"
                  title="Buat password acak"
                  onClick={() => setPassword(generatePassword())}
                >
                  <Wand2 className="h-4 w-4" />
                </Button>
              </div>
            </div>
            <div className="flex gap-2">
              <Button
                type="button"
                variant="ghost"
                className="flex-1"
                onClick={() => setShowForm(false)}
                disabled={isSubmitting}
              >
                Batal
              </Button>
              <Button type="submit" className="flex-1" disabled={isSubmitting}>
                {isSubmitting && (
                  <Loader2 className="h-4 w-4 mr-1 animate-spin" />
                )}
                Buat Akun
              </Button>
            </div>
          </form>
        ) : (
          <>
            <p className="text-sm text-muted-foreground">
              Pasien belum punya akun aplikasi. Buatkan akun agar pasien bisa
              ambil antrian & melihat riwayat berobat dari HP. Pasien juga bisa
              mengaktifkan sendiri dengan No. RM dan tanggal lahir.
            </p>
            <Button
              className="w-full"
              onClick={() => {
                setPassword(generatePassword());
                setShowForm(true);
              }}
            >
              <KeyRound className="h-4 w-4 mr-1" />
              Buat Akun Aplikasi
            </Button>
          </>
        )}
      </CardContent>

      <AlertDialog
        open={confirmAction !== null}
        onOpenChange={(open) => !open && !isActing && setConfirmAction(null)}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>
              {confirmAction === "reset"
                ? "Atur ulang password akun aplikasi?"
                : "Nonaktifkan akun aplikasi?"}
            </AlertDialogTitle>
            <AlertDialogDescription>
              {confirmAction === "reset"
                ? "Password baru akan dibuat otomatis dan ditampilkan sekali. Pasien akan keluar dari aplikasi di semua perangkat."
                : "Pasien tidak bisa masuk ke aplikasi sampai akun diaktifkan kembali, dan akan keluar dari semua perangkat. Data rekam medis tidak terpengaruh."}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={isActing}>Batal</AlertDialogCancel>
            <AlertDialogAction
              disabled={isActing}
              className={
                confirmAction === "deactivate"
                  ? "bg-destructive text-white hover:bg-destructive/90"
                  : undefined
              }
              onClick={(e) => {
                e.preventDefault();
                if (confirmAction === "reset") handleResetPassword();
                else handleSetStatus(false);
              }}
            >
              {isActing && <Loader2 className="h-4 w-4 mr-1 animate-spin" />}
              {confirmAction === "reset" ? "Atur Ulang Password" : "Nonaktifkan"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </Card>
  );
}
