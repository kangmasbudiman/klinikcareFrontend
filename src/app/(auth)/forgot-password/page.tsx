"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { motion } from "framer-motion";
import { isAxiosError } from "axios";
import { ArrowLeft, KeyRound, Loader2, Lock, Mail, MailCheck } from "lucide-react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import {
  forgotPasswordSchema,
  resetPasswordSchema,
  type ForgotPasswordFormData,
  type ResetPasswordFormData,
} from "@/lib/validations/auth";
import authService from "@/services/auth.service";

const RESEND_COOLDOWN = 60;

function apiErrorMessage(error: unknown, fallback: string): string {
  if (isAxiosError(error)) {
    if (error.response?.status === 429) {
      return "Terlalu banyak percobaan. Tunggu sebentar lalu coba lagi.";
    }
    const data = error.response?.data as
      | { message?: string; errors?: Record<string, string[]> }
      | undefined;
    const firstFieldError = data?.errors && Object.values(data.errors)[0]?.[0];
    return firstFieldError || data?.message || fallback;
  }
  return fallback;
}

function FieldError({ message }: { message?: string }) {
  if (!message) return null;
  return (
    <motion.p
      initial={{ opacity: 0, y: -10 }}
      animate={{ opacity: 1, y: 0 }}
      className="text-sm text-destructive"
    >
      {message}
    </motion.p>
  );
}

export default function ForgotPasswordPage() {
  const router = useRouter();
  const [email, setEmail] = useState<string | null>(null);
  const [isSending, setIsSending] = useState(false);
  const [isResetting, setIsResetting] = useState(false);
  const [resendIn, setResendIn] = useState(0);

  const emailForm = useForm<ForgotPasswordFormData>({
    resolver: zodResolver(forgotPasswordSchema),
    defaultValues: { email: "" },
  });

  const resetForm = useForm<ResetPasswordFormData>({
    resolver: zodResolver(resetPasswordSchema),
    defaultValues: { code: "", password: "", password_confirmation: "" },
  });

  useEffect(() => {
    if (resendIn <= 0) return;
    const timer = setTimeout(() => setResendIn((s) => s - 1), 1000);
    return () => clearTimeout(timer);
  }, [resendIn]);

  const sendCode = async (targetEmail: string) => {
    setIsSending(true);
    try {
      const res = await authService.forgotPassword(targetEmail);
      setEmail(targetEmail);
      setResendIn(RESEND_COOLDOWN);
      toast.success(res.message);
    } catch (error) {
      toast.error(apiErrorMessage(error, "Gagal mengirim kode. Coba lagi."));
    } finally {
      setIsSending(false);
    }
  };

  const onSubmitEmail = (data: ForgotPasswordFormData) => sendCode(data.email.trim());

  const onSubmitReset = async (data: ResetPasswordFormData) => {
    if (!email) return;
    setIsResetting(true);
    try {
      const res = await authService.resetPassword({ email, ...data });
      toast.success(res.message);
      router.push("/login");
    } catch (error) {
      toast.error(apiErrorMessage(error, "Gagal mengubah password. Coba lagi."));
    } finally {
      setIsResetting(false);
    }
  };

  if (email) {
    const { register, handleSubmit, formState } = resetForm;
    return (
      <Card className="border-0 shadow-xl">
        <CardHeader className="space-y-3 text-center">
          <div className="mx-auto w-14 h-14 bg-primary/10 rounded-full flex items-center justify-center">
            <MailCheck className="w-7 h-7 text-primary" />
          </div>
          <CardTitle className="text-2xl font-bold">Masukkan Kode</CardTitle>
          <CardDescription>
            Jika terdaftar, kode 6 digit telah dikirim ke{" "}
            <span className="font-medium text-foreground">{email}</span>. Kode
            berlaku 15 menit. Cek juga folder spam.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleSubmit(onSubmitReset)} className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="code">Kode verifikasi</Label>
              <Input
                id="code"
                inputMode="numeric"
                autoComplete="one-time-code"
                maxLength={6}
                placeholder="••••••"
                className="text-center text-2xl font-semibold tracking-[0.5em] h-14"
                {...register("code", {
                  onChange: (e) => {
                    e.target.value = e.target.value.replace(/\D/g, "").slice(0, 6);
                  },
                })}
              />
              <FieldError message={formState.errors.code?.message} />
              <div className="flex justify-between text-sm">
                <button
                  type="button"
                  className="text-primary hover:underline disabled:opacity-50"
                  disabled={isSending || isResetting}
                  onClick={() => {
                    setEmail(null);
                    resetForm.reset();
                  }}
                >
                  Ganti email
                </button>
                <button
                  type="button"
                  className="text-primary hover:underline disabled:text-muted-foreground disabled:no-underline"
                  disabled={resendIn > 0 || isSending}
                  onClick={() => sendCode(email)}
                >
                  {resendIn > 0 ? `Kirim ulang (${resendIn}d)` : "Kirim ulang kode"}
                </button>
              </div>
            </div>

            <div className="space-y-2">
              <Label htmlFor="password">Password baru</Label>
              <div className="relative">
                <Lock className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                <Input
                  id="password"
                  type="password"
                  autoComplete="new-password"
                  placeholder="Minimal 8 karakter"
                  className="pl-10"
                  {...register("password")}
                />
              </div>
              <FieldError message={formState.errors.password?.message} />
            </div>

            <div className="space-y-2">
              <Label htmlFor="password_confirmation">Ulangi password baru</Label>
              <div className="relative">
                <Lock className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                <Input
                  id="password_confirmation"
                  type="password"
                  autoComplete="new-password"
                  className="pl-10"
                  {...register("password_confirmation")}
                />
              </div>
              <FieldError message={formState.errors.password_confirmation?.message} />
            </div>

            <Button type="submit" className="w-full" disabled={isResetting}>
              {isResetting ? (
                <>
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  Menyimpan...
                </>
              ) : (
                <>
                  <KeyRound className="mr-2 h-4 w-4" />
                  Simpan Password Baru
                </>
              )}
            </Button>
          </form>

          <div className="mt-6 text-center">
            <Link
              href="/login"
              className="inline-flex items-center text-sm text-primary hover:underline"
            >
              <ArrowLeft className="mr-2 h-4 w-4" />
              Kembali ke Login
            </Link>
          </div>
        </CardContent>
      </Card>
    );
  }

  const { register, handleSubmit, formState } = emailForm;
  return (
    <Card className="border-0 shadow-xl">
      <CardHeader className="space-y-1 text-center">
        <CardTitle className="text-2xl font-bold">Lupa Password?</CardTitle>
        <CardDescription>
          Masukkan email akun Anda. Kami akan mengirim kode 6 digit untuk membuat
          password baru.
        </CardDescription>
      </CardHeader>
      <CardContent>
        <form onSubmit={handleSubmit(onSubmitEmail)} className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="email">Email</Label>
            <div className="relative">
              <Mail className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
              <Input
                id="email"
                type="email"
                placeholder="nama@email.com"
                className="pl-10"
                {...register("email")}
              />
            </div>
            <FieldError message={formState.errors.email?.message} />
          </div>

          <Button type="submit" className="w-full" disabled={isSending}>
            {isSending ? (
              <>
                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                Mengirim...
              </>
            ) : (
              "Kirim Kode"
            )}
          </Button>
        </form>

        <div className="mt-6 text-center">
          <Link
            href="/login"
            className="inline-flex items-center text-sm text-primary hover:underline"
          >
            <ArrowLeft className="mr-2 h-4 w-4" />
            Kembali ke Login
          </Link>
        </div>
      </CardContent>
    </Card>
  );
}
