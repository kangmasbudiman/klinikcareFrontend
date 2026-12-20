"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { motion } from "framer-motion";
import { toast } from "sonner";
import {
  ArrowRight,
  Building2,
  CheckCircle2,
  Eye,
  EyeOff,
  Hash,
  Loader2,
  Lock,
  Mail,
  Phone,
  User,
  XCircle,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { ClinicTypeModulePicker } from "@/components/clinic/clinic-type-module-picker";
import {
  CLINIC_TYPES,
  type ClinicModule,
  type ClinicType,
} from "@/lib/clinic-modules";
import { Logo } from "@/components/shared/logo";
import { useAuth } from "@/providers/auth-provider";
import clinicRegistrationService, {
  type ClinicRegistrationPayload,
} from "@/services/clinic-registration.service";

const CODE_PATTERN = /^[A-Z0-9]{3,20}$/;

type Errors = Partial<Record<keyof ClinicRegistrationPayload, string>>;
type CodeStatus = "idle" | "checking" | "available" | "taken" | "invalid";

const EMPTY: ClinicRegistrationPayload = {
  clinic_name: "",
  code: "",
  owner_name: "",
  phone: "",
  email: "",
  password: "",
  password_confirmation: "",
};

function validate(form: ClinicRegistrationPayload): Errors {
  const errors: Errors = {};
  if (!form.clinic_name.trim()) errors.clinic_name = "Nama klinik wajib diisi";
  if (!CODE_PATTERN.test(form.code))
    errors.code = "3–20 karakter, hanya huruf dan angka";
  if (!form.owner_name.trim()) errors.owner_name = "Nama Anda wajib diisi";
  if (!/^[0-9+\-\s]{8,20}$/.test(form.phone.trim()))
    errors.phone = "Nomor HP tidak valid";
  if (!/^\S+@\S+\.\S+$/.test(form.email.trim()))
    errors.email = "Email tidak valid";
  if (form.password.length < 8) errors.password = "Minimal 8 karakter";
  if (form.password_confirmation !== form.password)
    errors.password_confirmation = "Password tidak sama";
  return errors;
}

/**
 * Pendaftaran mandiri klinik baru dengan masa trial. Setelah berhasil,
 * pemilik langsung masuk ke dashboard sebagai Super Admin kliniknya.
 */
export default function DaftarKlinikPage() {
  const { login } = useAuth();
  const [form, setForm] = useState<ClinicRegistrationPayload>(EMPTY);
  const [errors, setErrors] = useState<Errors>({});
  const [codeStatus, setCodeStatus] = useState<CodeStatus>("idle");
  const [codeTouched, setCodeTouched] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const checkSeq = useRef(0);
  // Diisi dari server (CLINIC_TRIAL_DAYS / CLINIC_SELF_SIGNUP)
  const [trialDays, setTrialDays] = useState(14);
  const [signupOpen, setSignupOpen] = useState(true);
  const [clinicType, setClinicType] = useState<ClinicType>("umum");
  const [modules, setModules] = useState<ClinicModule[]>(
    () => [...(CLINIC_TYPES.find((t) => t.key === "umum")?.modules ?? [])],
  );

  useEffect(() => {
    clinicRegistrationService
      .checkCode({})
      .then((res) => {
        setTrialDays(res.trial_days);
        setSignupOpen(res.open);
      })
      .catch(() => {});
  }, []);

  const set = (key: keyof ClinicRegistrationPayload, value: string) => {
    setForm((f) => ({ ...f, [key]: value }));
    setErrors((e) => ({ ...e, [key]: undefined }));
  };

  // Usulkan kode dari nama klinik selama pengguna belum mengubah kode sendiri
  useEffect(() => {
    if (codeTouched || form.clinic_name.trim().length < 3) return;
    const id = setTimeout(async () => {
      try {
        const res = await clinicRegistrationService.checkCode({
          name: form.clinic_name,
        });
        if (res.suggestion) {
          setForm((f) => ({ ...f, code: res.suggestion! }));
          setErrors((e) => ({ ...e, code: undefined }));
        }
      } catch {
        // Usulan hanya bantuan; abaikan bila gagal
      }
    }, 400);
    return () => clearTimeout(id);
  }, [form.clinic_name, codeTouched]);

  // Cek ketersediaan kode
  useEffect(() => {
    if (!form.code) {
      setCodeStatus("idle");
      return;
    }
    if (!CODE_PATTERN.test(form.code)) {
      setCodeStatus("invalid");
      return;
    }
    const seq = ++checkSeq.current;
    setCodeStatus("checking");
    const id = setTimeout(async () => {
      try {
        const res = await clinicRegistrationService.checkCode({
          code: form.code,
        });
        if (seq === checkSeq.current) {
          setCodeStatus(res.available ? "available" : "taken");
        }
      } catch {
        if (seq === checkSeq.current) setCodeStatus("idle");
      }
    }, 350);
    return () => clearTimeout(id);
  }, [form.code]);

  const onSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const found = validate(form);
    if (codeStatus === "taken") found.code = "Kode sudah dipakai, pilih kode lain";
    setErrors(found);
    if (Object.keys(found).length > 0) return;

    setSubmitting(true);
    try {
      const res = await clinicRegistrationService.register({
        ...form,
        email: form.email.trim(),
        type: clinicType,
        modules,
      });
      toast.success(res.message, { duration: 6000 });
      // Langsung masuk sebagai admin klinik baru
      await login({ email: form.email.trim(), password: form.password });
    } catch (error) {
      const data = (
        error as {
          response?: {
            status?: number;
            data?: { message?: string; errors?: Record<string, string[]> };
          };
        }
      )?.response;
      if (data?.data?.errors) {
        const serverErrors: Errors = {};
        for (const [key, messages] of Object.entries(data.data.errors)) {
          serverErrors[key as keyof ClinicRegistrationPayload] = messages[0];
        }
        setErrors(serverErrors);
        toast.error("Periksa kembali data pendaftaran");
      } else if (data?.status === 429) {
        toast.error("Terlalu banyak percobaan. Coba lagi nanti.");
      } else {
        toast.error(data?.data?.message || "Pendaftaran gagal. Coba lagi.");
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.5 }}
    >
      <div className="relative">
        <div className="absolute -inset-1 bg-gradient-to-r from-primary-500 via-cyan-500 to-primary-500 rounded-2xl blur-xl opacity-20" />
        <div className="relative bg-white/80 backdrop-blur-xl rounded-2xl shadow-2xl border border-white/20 overflow-hidden">
          <div className="relative px-8 pt-8 pb-4">
            <div className="absolute top-0 left-0 right-0 h-1 bg-gradient-to-r from-primary-500 via-cyan-500 to-primary-500" />
            <div className="flex justify-center mb-6 lg:hidden">
              <Logo size="lg" variant="gradient" />
            </div>
            <div className="text-center">
              <span className="inline-block rounded-full bg-emerald-100 px-3 py-1 text-xs font-semibold text-emerald-700">
                Gratis {trialDays} hari · tanpa kartu kredit
              </span>
              <h1 className="mt-3 text-2xl font-bold text-gray-900">
                Daftarkan Klinik Anda
              </h1>
              <p className="mt-2 text-gray-600">
                Coba semua fitur Clinexa untuk klinik Anda
              </p>
            </div>
          </div>

          {!signupOpen ? (
            <div className="space-y-4 px-8 pb-8 text-center text-gray-600">
              <p>
                Pendaftaran klinik baru sedang ditutup. Hubungi kami untuk
                berlangganan Clinexa.
              </p>
              <Link
                href="/login"
                className="font-medium text-primary-600 hover:underline"
              >
                Kembali ke halaman masuk
              </Link>
            </div>
          ) : (
          <form onSubmit={onSubmit} className="space-y-4 px-8 pb-8" noValidate>
            <p className="text-xs font-semibold uppercase tracking-wide text-gray-500">
              Data klinik
            </p>
            <Field
              id="clinic_name"
              label="Nama klinik"
              icon={Building2}
              placeholder="Klinik Sehat Sentosa"
              value={form.clinic_name}
              error={errors.clinic_name}
              onChange={(v) => set("clinic_name", v)}
            />
            <div className="space-y-1.5">
              <Field
                id="code"
                label="Kode klinik"
                icon={Hash}
                placeholder="SEHAT"
                value={form.code}
                error={errors.code}
                onChange={(v) => {
                  setCodeTouched(true);
                  set("code", v.toUpperCase().replace(/[^A-Z0-9]/g, ""));
                }}
                suffix={<CodeBadge status={codeStatus} />}
                suffixWidth="wide"
              />
              {!errors.code && (
                <p className="text-xs text-gray-500">
                  Dipakai pasien saat aktivasi aplikasi dan untuk halaman kiosk.
                </p>
              )}
            </div>

            <p className="pt-2 text-xs font-semibold uppercase tracking-wide text-gray-500">
              Jenis & fitur klinik
            </p>
            <ClinicTypeModulePicker
              compact
              type={clinicType}
              modules={modules}
              onChange={(t, m) => {
                setClinicType(t);
                setModules(m);
              }}
            />

            <p className="pt-2 text-xs font-semibold uppercase tracking-wide text-gray-500">
              Akun pemilik / admin
            </p>
            <Field
              id="owner_name"
              label="Nama Anda"
              icon={User}
              placeholder="dr. Rina Wijaya"
              value={form.owner_name}
              error={errors.owner_name}
              onChange={(v) => set("owner_name", v)}
            />
            <div className="grid gap-4 sm:grid-cols-2">
              <Field
                id="phone"
                label="No. HP / WhatsApp"
                icon={Phone}
                type="tel"
                placeholder="0812…"
                value={form.phone}
                error={errors.phone}
                onChange={(v) => set("phone", v)}
              />
              <Field
                id="email"
                label="Email"
                icon={Mail}
                type="email"
                placeholder="nama@email.com"
                value={form.email}
                error={errors.email}
                onChange={(v) => set("email", v)}
              />
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              <Field
                id="password"
                label="Password"
                icon={Lock}
                type={showPassword ? "text" : "password"}
                placeholder="Min. 8 karakter"
                value={form.password}
                error={errors.password}
                onChange={(v) => set("password", v)}
                suffix={
                  <button
                    type="button"
                    aria-label={showPassword ? "Sembunyikan password" : "Tampilkan password"}
                    onClick={() => setShowPassword((s) => !s)}
                    className="text-gray-400 hover:text-gray-600"
                  >
                    {showPassword ? (
                      <EyeOff className="h-5 w-5" />
                    ) : (
                      <Eye className="h-5 w-5" />
                    )}
                  </button>
                }
              />
              <Field
                id="password_confirmation"
                label="Ulangi password"
                icon={Lock}
                type={showPassword ? "text" : "password"}
                value={form.password_confirmation}
                error={errors.password_confirmation}
                onChange={(v) => set("password_confirmation", v)}
              />
            </div>

            <Button
              type="submit"
              disabled={submitting}
              className="mt-2 w-full h-12 bg-gradient-to-r from-primary-600 to-primary-700 hover:from-primary-700 hover:to-primary-800 text-white font-semibold rounded-lg shadow-lg shadow-primary-500/30 group"
            >
              {submitting ? (
                <span className="flex items-center justify-center">
                  <Loader2 className="mr-2 h-5 w-5 animate-spin" />
                  Menyiapkan klinik…
                </span>
              ) : (
                <span className="flex items-center justify-center">
                  Mulai Trial Gratis
                  <ArrowRight className="ml-2 h-5 w-5 group-hover:translate-x-1 transition-transform" />
                </span>
              )}
            </Button>

            <p className="text-center text-sm text-gray-600">
              Sudah punya akun?{" "}
              <Link
                href="/login"
                className="font-medium text-primary-600 hover:underline"
              >
                Masuk
              </Link>
            </p>
          </form>
          )}
        </div>
      </div>
    </motion.div>
  );
}

function CodeBadge({ status }: { status: CodeStatus }) {
  if (status === "checking")
    return <Loader2 className="h-4 w-4 animate-spin text-gray-400" />;
  if (status === "available")
    return (
      <span className="flex items-center gap-1 text-xs font-medium text-emerald-600">
        <CheckCircle2 className="h-4 w-4" />
        Tersedia
      </span>
    );
  if (status === "taken")
    return (
      <span className="flex items-center gap-1 text-xs font-medium text-red-500">
        <XCircle className="h-4 w-4" />
        Sudah dipakai
      </span>
    );
  return null;
}

function Field({
  id,
  label,
  icon: Icon,
  value,
  onChange,
  error,
  type = "text",
  placeholder,
  suffix,
  suffixWidth = "narrow",
}: {
  id: string;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
  value: string;
  onChange: (value: string) => void;
  error?: string;
  type?: string;
  placeholder?: string;
  suffix?: React.ReactNode;
  suffixWidth?: "narrow" | "wide";
}) {
  return (
    <div className="space-y-1.5">
      <Label htmlFor={id} className="text-gray-700 font-medium">
        {label}
      </Label>
      <div className="relative">
        <Icon className="absolute left-3 top-1/2 h-5 w-5 -translate-y-1/2 text-gray-400" />
        <Input
          id={id}
          type={type}
          value={value}
          placeholder={placeholder}
          onChange={(e) => onChange(e.target.value)}
          aria-invalid={!!error}
          className={`h-11 pl-11 text-black ${suffix ? (suffixWidth === "wide" ? "pr-28" : "pr-10") : ""} ${
            error ? "border-red-400 focus-visible:ring-red-200" : "border-gray-200"
          }`}
        />
        {suffix && (
          <div className="absolute right-3 top-1/2 -translate-y-1/2">{suffix}</div>
        )}
      </div>
      {error && <p className="text-sm text-red-500">{error}</p>}
    </div>
  );
}
