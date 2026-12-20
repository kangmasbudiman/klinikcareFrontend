"use client";

import Link from "next/link";
import { Blocks } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/providers/auth-provider";
import {
  activeModules,
  moduleForPath,
  moduleInfo,
} from "@/lib/clinic-modules";

/** Halaman milik modul yang tidak aktif → tampilkan penjelasan, bukan halaman error. */
export function ModuleGate({
  pathname,
  children,
}: {
  pathname: string;
  children: React.ReactNode;
}) {
  const { user } = useAuth();
  const mod = moduleForPath(pathname);

  if (!user?.clinic || !mod || activeModules(user).includes(mod)) {
    return <>{children}</>;
  }

  const info = moduleInfo(mod);
  const canManage = user.role === "super_admin" || user.role === "admin_klinik";

  return (
    <div className="mx-auto mt-16 max-w-md rounded-2xl border bg-card p-8 text-center shadow-sm">
      <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-brand-soft text-brand-text">
        <Blocks className="h-7 w-7" />
      </div>
      <h1 className="text-lg font-semibold">
        Modul {info?.label ?? mod} belum aktif
      </h1>
      <p className="mt-2 text-sm text-muted-foreground">
        {canManage
          ? "Aktifkan modul ini di pengaturan jika klinik Anda membutuhkannya."
          : "Hubungi admin klinik untuk mengaktifkan modul ini."}
      </p>
      {canManage && (
        <Button asChild className="mt-5">
          <Link href="/master/modules">Atur Jenis & Modul Klinik</Link>
        </Button>
      )}
    </div>
  );
}
