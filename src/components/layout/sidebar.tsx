"use client";

import { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { motion, AnimatePresence } from "framer-motion";
import { ChevronLeft, ChevronDown, LogOut, X } from "lucide-react";

import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { ScrollArea } from "@/components/ui/scroll-area";
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Logo, LogoMini } from "@/components/shared/logo";
import { useAuth } from "@/providers/auth-provider";
import { useClinicSettings } from "@/providers/clinic-settings-provider";
import { activeModules } from "@/lib/clinic-modules";
import { TELE_VIEW_ROLES, canRole } from "@/lib/telemedicine";
import { useTelemedicineSummary } from "@/hooks/useTelemedicineSummary";
import {
  getNavigationForRole,
  type NavSection,
  type NavItem,
} from "@/config/navigation";
import { ROLE_LABELS, type UserRole } from "@/types";
import { getInitials } from "@/lib/utils";

interface SidebarProps {
  isCollapsed: boolean;
  onToggle: () => void;
  /** Layar kecil: tampil sebagai laci yang bisa ditutup */
  mobile?: boolean;
  mobileOpen?: boolean;
}

export function Sidebar({
  isCollapsed,
  onToggle,
  mobile = false,
  mobileOpen = false,
}: SidebarProps) {
  const pathname = usePathname();
  const { user, logout } = useAuth();
  const { settings } = useClinicSettings();
  // Menu harian terbuka; menu penyiapan (Master Data, User, Farmasi,
  // Laporan, Layar Publik) terlipat — terbuka otomatis bila halaman aktif.
  const [expandedSections, setExpandedSections] = useState<string[]>([
    "Menu Utama",
    "Pasien",
    "Operasional",
    "Rawat Inap",
    "Praktek",
    "Telemedisin",
    "Pembayaran",
    "Pendaftaran",
    "Antrian",
    "Resep",
    "Layanan",
    "Lainnya",
  ]);

  // Get clinic logo for mini version
  const clinicLogo = settings?.logo_url;
  const clinicName = settings?.name || "KlinikCare";

  const navigation = user
    ? getNavigationForRole(
        user.role as UserRole,
        user.clinic ? activeModules(user) : undefined,
      )
    : [];

  // Lencana Telemedisin: kasir/admin = menunggu konfirmasi bayar,
  // dokter = pesan pasien belum dibaca (atau sesi yang sedang berlangsung)
  const teleEnabled =
    !!user?.clinic &&
    activeModules(user).includes("telemedisin") &&
    canRole(TELE_VIEW_ROLES, user.role);
  const { summary: teleSummary } = useTelemedicineSummary(teleEnabled);
  const badgeFor = (item: NavItem): NavBadge | undefined => {
    if (item.badge !== "telemedicine" || !teleSummary) return undefined;
    if (user?.role === "dokter") {
      if (teleSummary.unread_messages > 0)
        return { count: teleSummary.unread_messages, tone: "alert", label: "pesan belum dibaca" };
      if (teleSummary.in_progress > 0)
        return { count: teleSummary.in_progress, tone: "live", label: "sedang berlangsung" };
      return undefined;
    }
    if (teleSummary.awaiting_confirmation > 0)
      return { count: teleSummary.awaiting_confirmation, tone: "alert", label: "menunggu konfirmasi" };
    return undefined;
  };

  const toggleSection = (title: string) => {
    setExpandedSections((prev) =>
      prev.includes(title) ? prev.filter((t) => t !== title) : [...prev, title],
    );
  };

  const isActive = (href: string) => pathname === href;
  const isSectionActive = (items: NavItem[]) =>
    items.some((item) => pathname.startsWith(item.href));

  return (
    <TooltipProvider delayDuration={0}>
      <motion.aside
        initial={false}
        animate={
          mobile
            ? { width: 256, x: mobileOpen ? 0 : -300 }
            : { width: isCollapsed ? 80 : 256, x: 0 }
        }
        transition={{ duration: 0.3, ease: "easeInOut" }}
        aria-hidden={mobile && !mobileOpen ? true : undefined}
        inert={mobile && !mobileOpen ? true : undefined}
        className={cn(
          "fixed left-4 top-4 bottom-4",
          mobile ? "z-50" : "z-40",
          "flex flex-col overflow-hidden rounded-[22px]",
          "bg-card shadow-lg dark:border dark:border-border",
        )}
      >
        {/* Logo */}
        <div className="flex h-16 items-center justify-between px-4">
          <AnimatePresence mode="wait">
            {isCollapsed ? (
              <motion.div
                key="mini-logo"
                initial={{ opacity: 0, scale: 0.8 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0, scale: 0.8 }}
                className="flex items-center justify-center w-full"
              >
                {clinicLogo ? (
                  <div className="w-10 h-10 rounded-xl overflow-hidden">
                    <img
                      src={clinicLogo}
                      alt={clinicName}
                      className="w-full h-full object-contain"
                    />
                  </div>
                ) : (
                  <LogoMini className="w-10 h-10" />
                )}
              </motion.div>
            ) : (
              <motion.div
                key="full-logo"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
              >
                <Logo
                  size="sm"
                  showText={true}
                  animated={false}
                  animatedText={true}
                  useClinicLogo={true}
                />
              </motion.div>
            )}
          </AnimatePresence>
          {!isCollapsed && (
            <Button
              variant="ghost"
              size="icon"
              onClick={onToggle}
              className="h-8 w-8 rounded-full hover:bg-muted"
              aria-label={mobile ? "Tutup menu" : "Ciutkan menu"}
            >
              {mobile ? <X className="h-4 w-4" /> : <ChevronLeft className="h-4 w-4" />}
            </Button>
          )}
        </div>

        {/* Collapse button when collapsed */}
        {isCollapsed && (
          <div className="flex justify-center py-2">
            <Button
              variant="ghost"
              size="icon"
              onClick={onToggle}
              className="h-8 w-8 hover:bg-muted"
              aria-label="Bentangkan menu"
            >
              <ChevronLeft className="h-4 w-4 rotate-180" />
            </Button>
          </div>
        )}

        {/* Navigation */}
        <ScrollArea className="flex-1 px-3 py-2">
          <nav className="space-y-1">
            {navigation.map((section: NavSection) => (
              <div key={section.title} className="mb-3">
                {!isCollapsed && (
                  <button
                    onClick={() => toggleSection(section.title)}
                    className={cn(
                      "flex items-center justify-between w-full px-3 py-1.5 mb-0.5",
                      "text-[11px] font-semibold uppercase tracking-[0.08em]",
                      "text-muted-foreground hover:text-foreground",
                      "rounded-full transition-colors",
                    )}
                  >
                    <span>{section.title}</span>
                    <ChevronDown
                      className={cn(
                        "h-3 w-3 transition-transform duration-200",
                        expandedSections.includes(section.title) ||
                          isSectionActive(section.items)
                          ? "rotate-180"
                          : "",
                      )}
                    />
                  </button>
                )}
                <AnimatePresence>
                  {(isCollapsed ||
                    expandedSections.includes(section.title) ||
                    isSectionActive(section.items)) && (
                    <motion.div
                      initial={{ height: 0, opacity: 0 }}
                      animate={{ height: "auto", opacity: 1 }}
                      exit={{ height: 0, opacity: 0 }}
                      transition={{ duration: 0.2 }}
                      className="space-y-1 overflow-hidden"
                    >
                      {section.items.map((item: NavItem) => (
                        <NavLink
                          key={item.href}
                          item={item}
                          isActive={isActive(item.href)}
                          isCollapsed={isCollapsed}
                          badge={badgeFor(item)}
                        />
                      ))}
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>
            ))}
          </nav>
        </ScrollArea>

        {/* User Profile */}
        <div className="m-3 rounded-2xl bg-primary p-3 text-primary-foreground">
          <div
            className={cn("flex items-center gap-3", isCollapsed && "flex-col")}
          >
            <Avatar className="h-10 w-10 ring-2 ring-brand">
              <AvatarImage src={user?.avatar} alt={user?.name} />
              <AvatarFallback className="bg-brand text-brand-foreground font-semibold">
                {user?.name ? getInitials(user.name) : "U"}
              </AvatarFallback>
            </Avatar>
            <AnimatePresence mode="wait">
              {!isCollapsed && (
                <motion.div
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  exit={{ opacity: 0 }}
                  className="flex-1 min-w-0"
                >
                  <p className="text-sm font-medium truncate">{user?.name}</p>
                  <p className="text-xs text-primary-foreground/60">
                    {user?.is_platform_admin
                      ? "Admin Platform"
                      : user?.role
                        ? ROLE_LABELS[user.role as UserRole]
                        : ""}
                  </p>
                </motion.div>
              )}
            </AnimatePresence>
            {isCollapsed ? (
              <Tooltip>
                <TooltipTrigger asChild>
                  <Button
                    variant="ghost"
                    size="icon"
                    onClick={logout}
                    aria-label="Keluar"
                    className="h-8 w-8 rounded-full text-primary-foreground/70 hover:bg-primary-foreground/10 hover:text-primary-foreground"
                  >
                    <LogOut className="h-4 w-4" />
                  </Button>
                </TooltipTrigger>
                <TooltipContent side="right">Keluar</TooltipContent>
              </Tooltip>
            ) : (
              <Button
                variant="ghost"
                size="icon"
                onClick={logout}
                aria-label="Keluar"
                className="h-8 w-8 rounded-full text-primary-foreground/70 hover:bg-primary-foreground/10 hover:text-primary-foreground"
              >
                <LogOut className="h-4 w-4" />
              </Button>
            )}
          </div>
        </div>
      </motion.aside>
    </TooltipProvider>
  );
}

interface NavBadge {
  count: number;
  /** alert = perlu tindakan (oranye), live = sedang berlangsung (hijau) */
  tone: "alert" | "live";
  label: string;
}

interface NavLinkProps {
  item: NavItem;
  isActive: boolean;
  isCollapsed: boolean;
  badge?: NavBadge;
}

function NavLink({ item, isActive, isCollapsed, badge }: NavLinkProps) {
  const Icon = item.icon;
  const badgeClass =
    badge?.tone === "live" ? "bg-emerald-500 text-white" : "bg-amber-500 text-white";

  const content = (
    <Link
      href={item.href}
      {...(item.newTab
        ? { target: "_blank", rel: "noopener noreferrer", title: "Buka di tab baru" }
        : {})}
      className={cn(
        "flex items-center gap-3 rounded-full px-3.5 py-2.5 text-[14.5px] font-medium",
        "transition-all duration-200 relative",
        isCollapsed && "justify-center px-2",
        isActive
          ? "bg-brand text-brand-foreground font-semibold"
          : "text-foreground/80 hover:text-foreground hover:bg-muted",
      )}
    >
      <Icon
        className={cn(
          "h-[18px] w-[18px] shrink-0",
          isActive ? "text-brand-foreground" : "",
        )}
      />
      <AnimatePresence mode="wait">
        {!isCollapsed && (
          <motion.span
            initial={{ opacity: 0, width: 0 }}
            animate={{ opacity: 1, width: "auto" }}
            exit={{ opacity: 0, width: 0 }}
            className="truncate"
          >
            {item.title}
          </motion.span>
        )}
      </AnimatePresence>
      {badge &&
        (isCollapsed ? (
          <span
            className={cn("absolute right-1.5 top-1.5 h-2.5 w-2.5 rounded-full ring-2 ring-card", badgeClass)}
            aria-label={`${badge.count} ${badge.label}`}
          />
        ) : (
          <span
            className={cn(
              "ml-auto min-w-[20px] rounded-full px-1.5 text-center text-[11px] font-semibold leading-5",
              badgeClass,
            )}
            title={`${badge.count} ${badge.label}`}
            aria-label={`${badge.count} ${badge.label}`}
          >
            {badge.count > 99 ? "99+" : badge.count}
          </span>
        ))}
    </Link>
  );

  if (isCollapsed) {
    return (
      <Tooltip>
        <TooltipTrigger asChild>{content}</TooltipTrigger>
        <TooltipContent side="right" className="font-medium">
          <p>{item.title}</p>
          {item.description && (
            <p className="text-xs text-muted-foreground">{item.description}</p>
          )}
        </TooltipContent>
      </Tooltip>
    );
  }

  return content;
}
