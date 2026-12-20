"use client";

import { useState, useEffect } from "react";
import { usePathname, useRouter } from "next/navigation";
import { motion } from "framer-motion";

import { cn } from "@/lib/utils";
import { Sidebar } from "@/components/layout/sidebar";
import { Header } from "@/components/layout/header";
import { PageTransition } from "@/components/layout/page-transition";
import { TrialBanner } from "@/components/layout/trial-banner";
import { ModuleGate } from "@/components/layout/module-gate";
import { AnimatedBackground } from "@/components/layout/animated-background";
import { useAuth } from "@/providers/auth-provider";
import { Toaster } from "@/components/ui/sonner";

export default function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [isMounted, setIsMounted] = useState(false);
  // Layar < 1024px: sidebar jadi laci (drawer) tertutup, dibuka lewat ☰
  const [isMobile, setIsMobile] = useState(false);
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const { isAuthenticated, isLoading, user } = useAuth();
  const router = useRouter();
  const pathname = usePathname();
  const isPlatformAdmin = !!user?.is_platform_admin;
  const onPlatformPage = pathname.startsWith("/platform");

  useEffect(() => {
    setIsMounted(true);
    const mq = window.matchMedia("(max-width: 1023px)");
    const update = () => {
      setIsMobile(mq.matches);
      if (!mq.matches) setMobileNavOpen(false);
    };
    update();
    mq.addEventListener("change", update);
    return () => mq.removeEventListener("change", update);
  }, []);

  // Tutup laci setiap pindah halaman
  useEffect(() => {
    setMobileNavOpen(false);
  }, [pathname]);

  // Kunci scroll halaman selama laci terbuka
  useEffect(() => {
    if (!mobileNavOpen) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = prev;
    };
  }, [mobileNavOpen]);

  useEffect(() => {
    if (!isLoading && !isAuthenticated) {
      router.push("/login");
    }
  }, [isAuthenticated, isLoading, router]);

  // Langganan habis: admin klinik hanya bisa membuka halaman Langganan
  const subscriptionExpired = !!user?.clinic?.subscription_expired;
  useEffect(() => {
    if (subscriptionExpired && pathname !== "/settings/subscription") {
      router.replace("/settings/subscription");
    }
  }, [subscriptionExpired, pathname, router]);

  // Admin platform hanya di /platform; user klinik tidak boleh ke /platform
  useEffect(() => {
    if (isLoading || !isAuthenticated) return;
    if (isPlatformAdmin && !onPlatformPage) router.replace("/platform/clinics");
    if (!isPlatformAdmin && onPlatformPage) router.replace("/dashboard");
  }, [isAuthenticated, isLoading, isPlatformAdmin, onPlatformPage, router]);

  // Show loading state
  if (!isMounted || isLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background">
        <motion.div
          animate={{ rotate: 360 }}
          transition={{ duration: 1, repeat: Infinity, ease: "linear" }}
          className="w-8 h-8 border-2 border-primary border-t-transparent rounded-full"
        />
      </div>
    );
  }

  // Don't render if not authenticated
  if (!isAuthenticated || isPlatformAdmin !== onPlatformPage) {
    return null;
  }

  return (
    <div className="relative isolate min-h-screen">
      <AnimatedBackground />

      {/* Latar gelap di belakang laci menu (HP/tablet) */}
      {isMobile && mobileNavOpen && (
        <div
          className="fixed inset-0 z-40 bg-black/40 backdrop-blur-[2px]"
          onClick={() => setMobileNavOpen(false)}
          aria-hidden="true"
        />
      )}

      {/* Sidebar */}
      <Sidebar
        isCollapsed={!isMobile && sidebarCollapsed}
        onToggle={() =>
          isMobile
            ? setMobileNavOpen(false)
            : setSidebarCollapsed(!sidebarCollapsed)
        }
        mobile={isMobile}
        mobileOpen={mobileNavOpen}
      />

      {/* Header */}
      <Header
        onMenuClick={() =>
          isMobile
            ? setMobileNavOpen((o) => !o)
            : setSidebarCollapsed(!sidebarCollapsed)
        }
        sidebarCollapsed={sidebarCollapsed}
        mobile={isMobile}
      />

      {/* Main content */}
      <main
        className={cn(
          "min-h-screen pt-24 transition-all duration-300",
          isMobile ? "pl-4" : sidebarCollapsed ? "pl-28" : "pl-[288px]",
        )}
      >
        <div className="w-full pb-8 pr-4 pt-2">
          {!isPlatformAdmin && (
            <TrialBanner
              clinic={user?.clinic}
              canManage={user?.role === "admin_klinik" || user?.role === "super_admin"}
            />
          )}
          <PageTransition>
            <ModuleGate pathname={pathname}>{children}</ModuleGate>
          </PageTransition>
        </div>
      </main>

      {/* Toast Notifications */}
      <Toaster position="top-right" richColors closeButton />
    </div>
  );
}
