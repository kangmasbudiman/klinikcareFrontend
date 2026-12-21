"use client";

import { useEffect, useState } from "react";
import { toast } from "sonner";
import { Clock, ExternalLink, Loader2, PhoneOff, Video, VideoOff } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { getApiErrorMessage } from "@/lib/api-error";
import { VIDEO_OPEN_BEFORE_MINUTES, formatClock, formatScheduleDate, parseClinicTime } from "@/lib/telemedicine";
import { cn } from "@/lib/utils";
import telemedicineService from "@/services/telemedicine.service";
import type { TeleconsultationStatus, TeleVideo } from "@/types/telemedicine";

/**
 * Ruang video Jitsi. Dibuka backend 10 menit sebelum jadwal (atau saat sesi
 * berlangsung). Iframe baru dimuat setelah dokter menekan Gabung agar
 * browser tidak langsung meminta izin kamera.
 */
export function VideoPanel({
  consultationId,
  canJoinVideo,
  scheduledAt,
  durationMinutes,
  status,
  className,
}: {
  consultationId: number;
  canJoinVideo: boolean;
  scheduledAt: string;
  durationMinutes: number;
  status: TeleconsultationStatus;
  className?: string;
}) {
  const [video, setVideo] = useState<TeleVideo | null>(null);
  const [loading, setLoading] = useState(false);
  const [joined, setJoined] = useState(false);
  const [now, setNow] = useState(() => Date.now());

  // Ruang ditutup (status berubah) → keluarkan iframe
  useEffect(() => {
    if (!canJoinVideo) {
      setJoined(false);
      setVideo(null);
    }
  }, [canJoinVideo]);

  // Hitung mundur sampai ruang dibuka
  useEffect(() => {
    if (canJoinVideo) return;
    const t = setInterval(() => setNow(Date.now()), 30_000);
    return () => clearInterval(t);
  }, [canJoinVideo]);

  const fetchVideo = async (): Promise<TeleVideo | null> => {
    if (video) return video;
    setLoading(true);
    try {
      const v = await telemedicineService.getVideo(consultationId);
      setVideo(v);
      return v;
    } catch (e) {
      toast.error("Ruang video belum bisa dibuka", { description: getApiErrorMessage(e) });
      return null;
    } finally {
      setLoading(false);
    }
  };

  const join = async () => {
    if (await fetchVideo()) setJoined(true);
  };

  const openNewTab = async () => {
    // Buka tab dulu (sinkron dengan klik) agar tidak diblokir popup blocker
    const win = window.open("about:blank", "_blank");
    const v = await fetchVideo();
    if (v && win) {
      win.opener = null;
      win.location.href = v.url;
      setJoined(false);
    } else {
      win?.close();
    }
  };

  const start = parseClinicTime(scheduledAt);
  const opensAt = start ? new Date(start.getTime() - VIDEO_OPEN_BEFORE_MINUTES * 60_000) : null;
  const minutesLeft = opensAt ? Math.ceil((opensAt.getTime() - now) / 60_000) : null;
  // Backend menutup ruang 60 menit setelah sesi seharusnya selesai (bila belum dimulai)
  const closed =
    !!start && now > start.getTime() + (durationMinutes + 60) * 60_000 && status === "confirmed";
  const sessionActive = (status === "confirmed" || status === "in_progress") && !closed;

  return (
    <Card className={cn("flex flex-col", className)}>
      <CardHeader className="pb-3">
        <CardTitle className="flex flex-wrap items-center justify-between gap-2 text-lg">
          <span className="flex items-center gap-2">
            <Video className="h-5 w-5 text-primary" />
            Video Call
          </span>
          {canJoinVideo && (
            <div className="flex gap-2">
              {joined && (
                <Button size="sm" variant="outline" className="text-destructive" onClick={() => setJoined(false)}>
                  <PhoneOff className="mr-1.5 h-4 w-4" />
                  Tutup Video
                </Button>
              )}
              <Button size="sm" variant="outline" onClick={openNewTab} disabled={loading}>
                <ExternalLink className="mr-1.5 h-4 w-4" />
                Buka di tab baru
              </Button>
            </div>
          )}
        </CardTitle>
      </CardHeader>
      <CardContent className="min-h-0 flex-1">
        {canJoinVideo ? (
          joined && video ? (
            <iframe
              key={video.url}
              src={video.url}
              title="Video konsultasi"
              allow="camera; microphone; fullscreen; display-capture; autoplay; clipboard-write"
              className="h-[60vh] min-h-[360px] w-full rounded-xl border bg-black 2xl:h-full"
            />
          ) : (
            <div className="flex min-h-[200px] w-full flex-col items-center justify-center gap-3 rounded-xl border border-dashed bg-muted/30 p-6 text-center">
              <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-emerald-100 text-emerald-600 dark:bg-emerald-950 dark:text-emerald-400">
                <Video className="h-7 w-7" />
              </div>
              <div>
                <p className="font-semibold">Ruang video sudah dibuka</p>
                <p className="text-sm text-muted-foreground">
                  Browser akan meminta izin kamera & mikrofon saat bergabung.
                </p>
              </div>
              <Button onClick={join} disabled={loading}>
                {loading ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Video className="mr-2 h-4 w-4" />}
                Gabung Video
              </Button>
            </div>
          )
        ) : (
          <div className="flex min-h-[180px] w-full flex-col items-center justify-center gap-3 rounded-xl border border-dashed bg-muted/30 p-6 text-center">
            <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-muted text-muted-foreground">
              {sessionActive ? <Clock className="h-7 w-7" /> : <VideoOff className="h-7 w-7" />}
            </div>
            {sessionActive && opensAt ? (
              <div>
                <p className="font-semibold">
                  {minutesLeft !== null && minutesLeft > 0
                    ? `Ruang video dibuka pukul ${opensAt.toLocaleTimeString("id-ID", { hour: "2-digit", minute: "2-digit" })}`
                    : "Ruang video sedang disiapkan…"}
                </p>
                <p className="text-sm text-muted-foreground">
                  {VIDEO_OPEN_BEFORE_MINUTES} menit sebelum jadwal ({formatScheduleDate(scheduledAt)},{" "}
                  {formatClock(scheduledAt)})
                  {minutesLeft !== null && minutesLeft > 0 && (
                    <> · {minutesLeft >= 120 ? `${Math.floor(minutesLeft / 60)} jam lagi` : `${minutesLeft} menit lagi`}</>
                  )}
                </p>
                <p className="mt-1 text-xs text-muted-foreground">
                  Sambil menunggu, Anda bisa membalas chat pasien.
                </p>
              </div>
            ) : (
              <p className="text-sm text-muted-foreground">
                {closed
                  ? "Waktu ruang video untuk jadwal ini sudah lewat."
                  : "Video call tidak tersedia untuk konsultasi ini."}
              </p>
            )}
          </div>
        )}
      </CardContent>
    </Card>
  );
}
