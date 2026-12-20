"use client";

import { useState, useEffect, useMemo, useRef } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  Bell,
  Search,
  Menu,
  Moon,
  Sun,
  User,
  Settings,
  LogOut,
  X,
  ShoppingCart,
  AlertTriangle,
  FileText,
  Loader2,
  Volume2,
  VolumeX,
  BellRing,
  BellOff,
  ChevronDown,
  ChevronRight,
  CornerDownLeft,
  CalendarDays,
} from "lucide-react";
import { useTheme } from "next-themes";
import { usePathname, useRouter } from "next/navigation";
import { getNavigationForRole, type NavItem } from "@/config/navigation";

import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { ThemePresetPicker } from "./theme-preset-picker";
import { activeModules, type ClinicModule } from "@/lib/clinic-modules";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Slider } from "@/components/ui/slider";
import { Switch } from "@/components/ui/switch";
import { Label } from "@/components/ui/label";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { useAuth } from "@/providers/auth-provider";
import { ROLE_LABELS, type UserRole } from "@/types";
import { getInitials } from "@/lib/utils";
import { useNotification } from "@/hooks/useNotification";
import { notificationService } from "@/services/notification.service";
import { RINGTONE_OPTIONS } from "@/lib/notification-sound";
import type { NotificationType } from "@/types/notification";
import { NOTIFICATION_TYPE_COLORS } from "@/types/notification";

interface HeaderProps {
  onMenuClick: () => void;
  sidebarCollapsed: boolean;
  mobile?: boolean;
}

// Icon mapping for notification types
const NotificationIcon = ({ type }: { type: NotificationType }) => {
  switch (type) {
    case "po_pending_approval":
    case "po_approved":
    case "po_rejected":
      return <ShoppingCart className="h-4 w-4" />;
    case "low_stock":
    case "expiring_medicine":
      return <AlertTriangle className="h-4 w-4" />;
    default:
      return <FileText className="h-4 w-4" />;
  }
};

interface FlatNavItem extends NavItem {
  section: string;
}

function flattenNav(
  role: string | undefined,
  modules?: ClinicModule[],
): FlatNavItem[] {
  if (!role) return [];
  return getNavigationForRole(role as UserRole, modules).flatMap((section) =>
    section.items.flatMap((item) => [
      { ...item, section: section.title },
      ...(item.children ?? []).map((child) => ({ ...child, section: item.title })),
    ]),
  );
}

/** Pencarian menu: ketik nama halaman lalu Enter. Pintasan Ctrl/⌘ + K. */
function MenuSearch({ items }: { items: FlatNavItem[] }) {
  const router = useRouter();
  const inputRef = useRef<HTMLInputElement>(null);
  const [query, setQuery] = useState("");
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        inputRef.current?.focus();
        setOpen(true);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  const results = useMemo(() => {
    const q = query.trim().toLowerCase();
    const list = q
      ? items.filter((i) =>
          `${i.title} ${i.section} ${i.description ?? ""}`.toLowerCase().includes(q),
        )
      : items;
    return list.slice(0, 7);
  }, [items, query]);

  const go = (item?: FlatNavItem) => {
    if (!item) return;
    if (item.newTab) window.open(item.href, "_blank", "noopener");
    else router.push(item.href);
    setQuery("");
    setOpen(false);
    inputRef.current?.blur();
  };

  return (
    <div className="relative hidden w-full max-w-[340px] xl:block">
      <Search className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
      <input
        ref={inputRef}
        value={query}
        onChange={(e) => {
          setQuery(e.target.value);
          setActive(0);
          setOpen(true);
        }}
        onFocus={() => setOpen(true)}
        onBlur={() => setTimeout(() => setOpen(false), 150)}
        onKeyDown={(e) => {
          if (e.key === "ArrowDown") {
            e.preventDefault();
            setActive((a) => Math.min(a + 1, results.length - 1));
          } else if (e.key === "ArrowUp") {
            e.preventDefault();
            setActive((a) => Math.max(a - 1, 0));
          } else if (e.key === "Enter") {
            go(results[active]);
          } else if (e.key === "Escape") {
            inputRef.current?.blur();
          }
        }}
        placeholder="Cari menu…"
        aria-label="Cari menu"
        className="h-10 w-full rounded-full border border-transparent bg-muted/70 pl-10 pr-16 text-sm outline-none transition-colors placeholder:text-muted-foreground focus:border-border focus:bg-card"
      />
      <kbd className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 rounded-md border bg-card px-1.5 py-0.5 font-sans text-[10px] font-medium text-muted-foreground">
        Ctrl K
      </kbd>

      <AnimatePresence>
        {open && (
          <motion.div
            initial={{ opacity: 0, y: -4 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -4 }}
            transition={{ duration: 0.12 }}
            className="absolute left-0 right-0 top-12 z-50 overflow-hidden rounded-2xl border bg-popover p-1.5 shadow-xl"
          >
            {results.length === 0 ? (
              <p className="px-3 py-6 text-center text-sm text-muted-foreground">Menu tidak ditemukan</p>
            ) : (
              results.map((item, i) => {
                const Icon = item.icon;
                return (
                  <button
                    key={item.href}
                    type="button"
                    onMouseDown={(e) => e.preventDefault()}
                    onMouseEnter={() => setActive(i)}
                    onClick={() => go(item)}
                    className={cn(
                      "flex w-full items-center gap-3 rounded-xl px-2.5 py-2 text-left transition-colors",
                      i === active ? "bg-muted" : "hover:bg-muted/60",
                    )}
                  >
                    <span
                      className={cn(
                        "flex h-8 w-8 shrink-0 items-center justify-center rounded-lg",
                        i === active ? "bg-brand text-brand-foreground" : "bg-muted text-muted-foreground",
                      )}
                    >
                      <Icon className="h-4 w-4" />
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-sm font-medium">{item.title}</span>
                      <span className="block truncate text-xs text-muted-foreground">
                        {item.section}
                        {item.description && ` · ${item.description}`}
                      </span>
                    </span>
                    {i === active && <CornerDownLeft className="h-3.5 w-3.5 text-muted-foreground" />}
                  </button>
                );
              })
            )}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

export function Header({ onMenuClick, sidebarCollapsed, mobile = false }: HeaderProps) {
  const { user, logout } = useAuth();
  const { theme, setTheme, resolvedTheme } = useTheme();
  const router = useRouter();
  const pathname = usePathname();
  const [mounted, setMounted] = useState(false);
  const [scrolled, setScrolled] = useState(false);

  const modulesKey = user?.clinic?.modules?.join(",");
  const navItems = useMemo(
    () => flattenNav(user?.role, user?.clinic ? activeModules(user) : undefined),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [user?.role, modulesKey],
  );
  // Halaman aktif = menu dengan href terpanjang yang cocok dengan URL.
  const current = useMemo(
    () =>
      navItems
        .filter((i) => pathname === i.href || pathname.startsWith(`${i.href}/`))
        .sort((a, b) => b.href.length - a.href.length)[0],
    [navItems, pathname],
  );
  const roleLabel = user?.is_platform_admin
    ? "Admin Platform"
    : user?.role
      ? ROLE_LABELS[user.role as UserRole]
      : "";
  const greeting = useMemo(() => {
    const h = new Date().getHours();
    if (h < 11) return "Selamat pagi";
    if (h < 15) return "Selamat siang";
    if (h < 19) return "Selamat sore";
    return "Selamat malam";
  }, []);
  const today = useMemo(
    () =>
      new Date().toLocaleDateString("id-ID", {
        weekday: "long",
        day: "numeric",
        month: "long",
      }),
    [],
  );

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 8);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);
  const [notificationOpen, setNotificationOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);

  // Check if user is admin
  const isAdmin = user?.role === "super_admin" || user?.role === "admin_klinik";

  // Use notification hook (only for admins)
  const {
    notifications,
    unreadCount,
    loading: loadingNotifications,
    refresh: refreshNotifications,
    soundEnabled,
    setSoundEnabled,
    soundVolume,
    setSoundVolume,
    ringtone,
    setRingtone,
    previewRingtone,
    browserNotificationEnabled,
    setBrowserNotificationEnabled,
    browserNotificationPermission,
    requestBrowserNotificationPermission,
    handleNotificationClick: onNotificationClick,
    markAsRead,
    markAllAsRead,
    testSound,
    isRinging,
    stopRinging,
  } = useNotification({
    enabled: isAdmin,
    refreshInterval: 30000,
  });

  // Prevent hydration mismatch
  useEffect(() => {
    setMounted(true);
  }, []);

  // Refresh when dropdown opens
  useEffect(() => {
    if (notificationOpen && isAdmin) {
      refreshNotifications();
    }
  }, [notificationOpen, isAdmin, refreshNotifications]);

  const handleNotificationClick = (notification: any) => {
    onNotificationClick(notification);
    stopRinging(); // Stop ringing when notification clicked
    setNotificationOpen(false);
  };

  // Stop ringing when dropdown opens
  const handleNotificationDropdownOpen = (open: boolean) => {
    setNotificationOpen(open);
    if (open && isRinging) {
      stopRinging();
    }
  };

  const toggleTheme = () => {
    setTheme(resolvedTheme === "dark" ? "light" : "dark");
  };

  return (
    <header
      className={cn(
        "fixed right-4 top-4 z-30 flex h-16 items-center gap-4 rounded-[22px] px-3 pl-4",
        "border border-border/60 bg-card/70 backdrop-blur-xl",
        "transition-all duration-300",
        scrolled ? "shadow-[0_12px_32px_-12px_rgb(0_0_0/0.18)]" : "shadow-[0_1px_2px_rgb(0_0_0/0.04)]",
        mobile ? "left-4 gap-2" : sidebarCollapsed ? "left-28" : "left-[288px]",
      )}
    >
      {/* Left side: menu + judul halaman */}
      <div className="flex min-w-0 flex-1 items-center gap-3">
        <Button
          variant="ghost"
          size="icon"
          onClick={onMenuClick}
          className="h-9 w-9 shrink-0 rounded-full lg:hidden"
          aria-label="Buka menu"
        >
          <Menu className="h-5 w-5" />
        </Button>

        {current ? (
          <span className="hidden h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-brand text-brand-foreground sm:flex">
            <current.icon className="h-[18px] w-[18px]" />
          </span>
        ) : null}
        <div className="min-w-0">
          <p className="truncate text-[15px] font-semibold leading-tight tracking-tight">
            {greeting}, {user?.name ?? ""} 👋
          </p>
          <div className="mt-0.5 flex min-w-0 items-center gap-1 text-xs text-muted-foreground">
            <span className="shrink-0">{current?.section ?? "Clinexa"}</span>
            <ChevronRight className="h-3 w-3 shrink-0 opacity-60" />
            <span className="truncate font-medium text-foreground/80">{current?.title ?? "Beranda"}</span>
            <span className="hidden shrink-0 items-center gap-1 pl-2 2xl:flex">
              <CalendarDays className="h-3 w-3" />
              {today}
            </span>
          </div>
        </div>
      </div>

      <MenuSearch items={navItems} />

      {/* Right side */}
      <div className="flex shrink-0 items-center gap-2">
        <div className="flex items-center gap-0.5 rounded-full bg-muted/70 p-1">
        {/* Tema & suara: disembunyikan di HP agar header tidak sesak */}
        <div className="hidden items-center gap-0.5 sm:flex">
        {/* Theme toggle */}
        {mounted && (
          <Button
            variant="ghost"
            size="icon"
            onClick={toggleTheme}
            aria-label="Ganti tema"
            className="relative h-8 w-8 rounded-full text-foreground/75 hover:bg-card hover:text-foreground hover:shadow-sm"
          >
            <AnimatePresence mode="wait">
              {resolvedTheme === "dark" ? (
                <motion.div
                  key="moon"
                  initial={{ rotate: -90, opacity: 0 }}
                  animate={{ rotate: 0, opacity: 1 }}
                  exit={{ rotate: 90, opacity: 0 }}
                  transition={{ duration: 0.2 }}
                >
                  <Moon className="h-[18px] w-[18px]" />
                </motion.div>
              ) : (
                <motion.div
                  key="sun"
                  initial={{ rotate: 90, opacity: 0 }}
                  animate={{ rotate: 0, opacity: 1 }}
                  exit={{ rotate: -90, opacity: 0 }}
                  transition={{ duration: 0.2 }}
                >
                  <Sun className="h-[18px] w-[18px]" />
                </motion.div>
              )}
            </AnimatePresence>
            <span className="sr-only">Ganti tema</span>
          </Button>
        )}

        {mounted && <ThemePresetPicker />}

        {/* Notification Settings */}
        {isAdmin && (
          <Popover open={settingsOpen} onOpenChange={setSettingsOpen}>
            <PopoverTrigger asChild>
              <Button
                variant="ghost"
                size="icon"
                className="relative h-8 w-8 rounded-full text-foreground/75 hover:bg-card hover:text-foreground hover:shadow-sm"
                aria-label="Pengaturan notifikasi suara"
              >
                {soundEnabled ? (
                  <Volume2 className="h-[18px] w-[18px]" />
                ) : (
                  <VolumeX className="h-[18px] w-[18px] text-muted-foreground" />
                )}
              </Button>
            </PopoverTrigger>
            <PopoverContent align="end" className="w-80">
              <div className="space-y-4">
                <h4 className="font-medium text-sm">Pengaturan Notifikasi</h4>

                {/* Sound Settings */}
                <div className="space-y-3">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      {soundEnabled ? (
                        <Volume2 className="h-4 w-4" />
                      ) : (
                        <VolumeX className="h-4 w-4 text-muted-foreground" />
                      )}
                      <Label htmlFor="sound-enabled" className="text-sm">
                        Suara Notifikasi
                      </Label>
                    </div>
                    <Switch
                      id="sound-enabled"
                      checked={soundEnabled}
                      onCheckedChange={setSoundEnabled}
                    />
                  </div>

                  {soundEnabled && (
                    <div className="space-y-3">
                      {/* Ringtone Selection */}
                      <div className="space-y-2">
                        <Label className="text-xs text-muted-foreground">
                          Pilih Ringtone
                        </Label>
                        <div className="grid grid-cols-2 gap-2">
                          {RINGTONE_OPTIONS.map((option) => (
                            <Button
                              key={option.value}
                              variant={
                                ringtone === option.value
                                  ? "default"
                                  : "outline"
                              }
                              size="sm"
                              className="w-full text-xs"
                              onClick={() => {
                                setRingtone(option.value);
                                previewRingtone(option.value);
                              }}
                            >
                              {option.label}
                            </Button>
                          ))}
                        </div>
                      </div>

                      {/* Volume */}
                      <div className="space-y-2">
                        <div className="flex items-center justify-between">
                          <Label className="text-xs text-muted-foreground">
                            Volume
                          </Label>
                          <span className="text-xs text-muted-foreground">
                            {Math.round(soundVolume * 100)}%
                          </span>
                        </div>
                        <Slider
                          value={[soundVolume]}
                          onValueChange={([value]) => setSoundVolume(value)}
                          max={1}
                          step={0.1}
                          className="w-full"
                        />
                      </div>

                      {/* Test Button */}
                      <Button
                        variant="outline"
                        size="sm"
                        className="w-full"
                        onClick={testSound}
                      >
                        Test Suara
                      </Button>
                    </div>
                  )}
                </div>

                <DropdownMenuSeparator />

                {/* Browser Notification Settings */}
                <div className="space-y-3">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      {browserNotificationEnabled ? (
                        <BellRing className="h-4 w-4" />
                      ) : (
                        <BellOff className="h-4 w-4 text-muted-foreground" />
                      )}
                      <Label htmlFor="browser-notif" className="text-sm">
                        Notifikasi Browser
                      </Label>
                    </div>
                    <Switch
                      id="browser-notif"
                      checked={browserNotificationEnabled}
                      onCheckedChange={setBrowserNotificationEnabled}
                    />
                  </div>

                  {browserNotificationEnabled &&
                    browserNotificationPermission !== "granted" && (
                      <div className="p-2 bg-yellow-50 dark:bg-yellow-900/20 rounded-md">
                        <p className="text-xs text-yellow-800 dark:text-yellow-200 mb-2">
                          Izin notifikasi browser belum diberikan
                        </p>
                        <Button
                          variant="outline"
                          size="sm"
                          className="w-full"
                          onClick={requestBrowserNotificationPermission}
                        >
                          Minta Izin
                        </Button>
                      </div>
                    )}

                  {browserNotificationEnabled &&
                    browserNotificationPermission === "granted" && (
                      <p className="text-xs text-green-600 dark:text-green-400">
                        Notifikasi browser aktif
                      </p>
                    )}

                  {browserNotificationPermission === "denied" && (
                    <p className="text-xs text-red-600 dark:text-red-400">
                      Notifikasi browser diblokir. Aktifkan di pengaturan
                      browser.
                    </p>
                  )}
                </div>
              </div>
            </PopoverContent>
          </Popover>
        )}
        </div>

        {/* Notifications */}
        <DropdownMenu
          open={notificationOpen}
          onOpenChange={handleNotificationDropdownOpen}
        >
          <DropdownMenuTrigger asChild>
            <Button
              variant="ghost"
              size="icon"
              className={cn(
                "relative h-8 w-8 rounded-full text-foreground/75 hover:bg-card hover:text-foreground hover:shadow-sm",
                isRinging && "animate-pulse",
              )}
              aria-label="Notifikasi"
            >
              {isRinging ? (
                <motion.div
                  animate={{ rotate: [0, -15, 15, -15, 15, 0] }}
                  transition={{
                    duration: 0.5,
                    repeat: Infinity,
                    repeatDelay: 1,
                  }}
                >
                  <BellRing className="h-5 w-5 text-destructive" />
                </motion.div>
              ) : (
                <Bell className="h-[18px] w-[18px]" />
              )}
              {unreadCount > 0 && (
                <motion.span
                  initial={{ scale: 0 }}
                  animate={{ scale: 1 }}
                  className={cn(
                    "absolute -top-1 -right-1 flex h-[18px] min-w-[18px] items-center justify-center rounded-full px-1 text-[10px] font-semibold ring-2 ring-card",
                    isRinging
                      ? "bg-destructive text-destructive-foreground animate-ping"
                      : "bg-destructive text-destructive-foreground",
                  )}
                >
                  {unreadCount > 99 ? "99+" : unreadCount}
                </motion.span>
              )}
              {isRinging && (
                <motion.span
                  initial={{ scale: 0 }}
                  animate={{ scale: [1, 1.5, 1] }}
                  transition={{ duration: 1, repeat: Infinity }}
                  className="absolute inset-0 rounded-md bg-destructive/20"
                />
              )}
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-96">
            <DropdownMenuLabel className="flex items-center justify-between">
              <span className="font-semibold">Notifikasi</span>
              <div className="flex items-center gap-2">
                {isRinging && (
                  <Button
                    variant="destructive"
                    size="sm"
                    className="h-6 text-xs"
                    onClick={(e) => {
                      e.preventDefault();
                      stopRinging();
                    }}
                  >
                    <VolumeX className="h-3 w-3 mr-1" />
                    Stop
                  </Button>
                )}
                {unreadCount > 0 && (
                  <Button
                    variant="ghost"
                    size="sm"
                    className="h-6 text-xs text-primary hover:text-primary/80"
                    onClick={(e) => {
                      e.preventDefault();
                      markAllAsRead();
                    }}
                  >
                    Tandai Dibaca
                  </Button>
                )}
              </div>
            </DropdownMenuLabel>
            <DropdownMenuSeparator />

            {loadingNotifications ? (
              <div className="flex items-center justify-center py-8">
                <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
              </div>
            ) : notifications.length === 0 ? (
              <div className="flex flex-col items-center justify-center py-8 text-muted-foreground">
                <Bell className="h-8 w-8 mb-2 opacity-50" />
                <p className="text-sm">Tidak ada notifikasi</p>
              </div>
            ) : (
              <div className="max-h-[400px] overflow-y-auto">
                {notifications.map((notification) => (
                  <DropdownMenuItem
                    key={notification.id}
                    className={cn(
                      "flex items-start gap-3 p-3 cursor-pointer",
                      !notification.read && "bg-primary/5",
                    )}
                    onClick={() => handleNotificationClick(notification)}
                  >
                    <div
                      className={cn(
                        "flex items-center justify-center h-8 w-8 rounded-full shrink-0",
                        NOTIFICATION_TYPE_COLORS[notification.type],
                        "text-white",
                      )}
                    >
                      <NotificationIcon type={notification.type} />
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2">
                        {!notification.read && (
                          <span className="h-2 w-2 rounded-full bg-primary shrink-0" />
                        )}
                        <p
                          className={cn(
                            "text-sm truncate",
                            !notification.read && "font-medium",
                          )}
                        >
                          {notification.title}
                        </p>
                      </div>
                      <p className="text-xs text-muted-foreground mt-0.5 line-clamp-2">
                        {notification.message}
                      </p>
                      <p className="text-xs text-muted-foreground mt-1">
                        {notificationService.formatTime(
                          notification.created_at,
                        )}
                      </p>
                    </div>
                  </DropdownMenuItem>
                ))}
              </div>
            )}

            {notifications.length > 0 && (
              <>
                <DropdownMenuSeparator />
                <DropdownMenuItem
                  className="justify-center text-primary font-medium"
                  onClick={() => {
                    router.push(
                      "/pharmacy/purchase-orders?status=pending_approval",
                    );
                    setNotificationOpen(false);
                  }}
                >
                  Lihat semua PO pending
                </DropdownMenuItem>
              </>
            )}
          </DropdownMenuContent>
        </DropdownMenu>

        </div>

        {/* User menu */}
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <button
              type="button"
              className="flex items-center gap-2.5 rounded-full py-1 pl-1 pr-2 transition-colors hover:bg-muted/70 md:pr-3"
              aria-label="Menu akun"
            >
              <Avatar className="h-9 w-9 ring-2 ring-brand">
                <AvatarImage src={user?.avatar} alt={user?.name} />
                <AvatarFallback className="bg-primary text-primary-foreground font-semibold text-xs">
                  {user?.name ? getInitials(user.name) : "U"}
                </AvatarFallback>
              </Avatar>
              <span className="hidden min-w-0 text-left md:block">
                <span className="block max-w-[140px] truncate text-sm font-semibold leading-tight">
                  {user?.name}
                </span>
                <span className="block max-w-[140px] truncate text-[11px] text-muted-foreground">
                  {roleLabel}
                </span>
              </span>
              <ChevronDown className="hidden h-4 w-4 text-muted-foreground md:block" />
            </button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-56">
            <DropdownMenuLabel>
              <div className="flex flex-col space-y-1">
                <p className="text-sm font-semibold">{user?.name}</p>
                <p className="text-xs text-muted-foreground">{user?.email}</p>
                <span className="inline-flex items-center px-2 py-0.5 mt-1 rounded-full text-xs font-medium bg-primary/10 text-primary w-fit">
                  {roleLabel}
                </span>
              </div>
            </DropdownMenuLabel>
            <DropdownMenuSeparator />
            <DropdownMenuItem className="cursor-pointer">
              <User className="mr-2 h-4 w-4" />
              Profil Saya
            </DropdownMenuItem>
            <DropdownMenuItem className="cursor-pointer">
              <Settings className="mr-2 h-4 w-4" />
              Pengaturan
            </DropdownMenuItem>
            <DropdownMenuSeparator />
            <DropdownMenuItem
              onClick={logout}
              className="text-destructive cursor-pointer focus:text-destructive focus:bg-destructive/10"
            >
              <LogOut className="mr-2 h-4 w-4" />
              Keluar
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>
    </header>
  );
}
