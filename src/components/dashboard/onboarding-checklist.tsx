"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { motion } from "framer-motion";
import { CheckCircle2, ChevronRight, Circle, Rocket, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import onboardingService, {
  type OnboardingStatus,
} from "@/services/onboarding.service";

/**
 * Kartu "Mulai di sini" untuk admin klinik baru. Langkah tercentang otomatis
 * dari data klinik; kartu hilang sendiri setelah semua langkah wajib selesai,
 * atau bisa disembunyikan manual (diingat per klinik di browser ini).
 */
export function OnboardingChecklist({ clinicCode }: { clinicCode?: string }) {
  const storageKey = `clinexa:onboarding-hidden:${clinicCode ?? "default"}`;
  const [status, setStatus] = useState<OnboardingStatus | null>(null);
  const [hidden, setHidden] = useState(true);

  useEffect(() => {
    if (localStorage.getItem(storageKey) === "1") return;
    let cancelled = false;
    onboardingService
      .getStatus()
      .then((data) => {
        if (cancelled) return;
        setStatus(data);
        setHidden(data.all_required_done);
      })
      .catch(() => {
        // Checklist hanya pelengkap: kalau gagal dimuat, dashboard tetap jalan.
      });
    return () => {
      cancelled = true;
    };
  }, [storageKey]);

  if (hidden || !status) return null;

  const percent = Math.round((status.completed / status.total) * 100);
  const nextKey = status.steps.find((s) => !s.done)?.key;

  const dismiss = () => {
    localStorage.setItem(storageKey, "1");
    setHidden(true);
  };

  return (
    <motion.div
      initial={{ opacity: 0, y: -10 }}
      animate={{ opacity: 1, y: 0 }}
      className="overflow-hidden rounded-2xl border border-primary/20 bg-card shadow-sm"
    >
      <div className="flex flex-col gap-4 bg-gradient-to-r from-primary/10 via-primary/5 to-transparent p-5 sm:flex-row sm:items-center">
        <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-brand text-brand-foreground">
          <Rocket className="h-6 w-6" />
        </div>
        <div className="min-w-0 flex-1">
          <h2 className="text-lg font-semibold tracking-tight">
            Mulai di sini: siapkan klinik Anda
          </h2>
          <p className="text-sm text-muted-foreground">
            {status.completed} dari {status.total} langkah selesai. Langkah
            tercentang otomatis setelah datanya diisi.
          </p>
          <div className="mt-3 h-2 w-full max-w-md overflow-hidden rounded-full bg-muted">
            <div
              className="h-full rounded-full bg-primary transition-all"
              style={{ width: `${percent}%` }}
            />
          </div>
        </div>
        <Button
          variant="ghost"
          size="sm"
          onClick={dismiss}
          className="self-start text-muted-foreground"
        >
          <X className="mr-1 h-4 w-4" />
          Sembunyikan
        </Button>
      </div>

      <ol className="grid gap-px bg-border/60 sm:grid-cols-2 xl:grid-cols-3">
        {status.steps.map((step, i) => {
          const isNext = step.key === nextKey;
          return (
            <li key={step.key} className="bg-card">
              <Link
                href={step.href}
                className={cn(
                  "group flex h-full items-start gap-3 p-4 transition-colors hover:bg-muted/60",
                  isNext && "bg-primary/5",
                )}
              >
                {step.done ? (
                  <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-emerald-500" />
                ) : (
                  <Circle
                    className={cn(
                      "mt-0.5 h-5 w-5 shrink-0",
                      isNext ? "text-primary" : "text-muted-foreground/50",
                    )}
                  />
                )}
                <div className="min-w-0 flex-1">
                  <p
                    className={cn(
                      "text-sm font-medium",
                      step.done && "text-muted-foreground line-through",
                    )}
                  >
                    {i + 1}. {step.title}
                    {step.optional && (
                      <span className="ml-2 rounded-full bg-muted px-2 py-0.5 text-[11px] font-normal text-muted-foreground no-underline">
                        opsional
                      </span>
                    )}
                  </p>
                  <p className="mt-0.5 text-xs text-muted-foreground">
                    {step.description}
                  </p>
                </div>
                {!step.done && (
                  <ChevronRight className="mt-0.5 h-4 w-4 shrink-0 text-muted-foreground transition-transform group-hover:translate-x-0.5" />
                )}
              </Link>
            </li>
          );
        })}
      </ol>
    </motion.div>
  );
}
