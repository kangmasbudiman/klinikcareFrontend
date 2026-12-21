"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import {
  Download,
  FileText,
  ImageIcon,
  Loader2,
  MessageSquare,
  Paperclip,
  Send,
  X,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Textarea } from "@/components/ui/textarea";
import { getApiErrorMessage } from "@/lib/api-error";
import { notifyTelemedicineChanged } from "@/lib/telemedicine";
import { cn } from "@/lib/utils";
import telemedicineService from "@/services/telemedicine.service";
import type { TeleMessage, TeleMessagesMeta } from "@/types/telemedicine";

const POLL_MS = 4000;
const MAX_FILE_BYTES = 5 * 1024 * 1024;
const ACCEPT = "image/jpeg,image/png,image/webp,application/pdf";

const timeOf = (iso: string) =>
  new Date(iso).toLocaleTimeString("id-ID", { hour: "2-digit", minute: "2-digit" });
const dayOf = (iso: string) =>
  new Date(iso).toLocaleDateString("id-ID", { weekday: "long", day: "numeric", month: "long", year: "numeric" });

/**
 * Chat konsultasi (tanpa websocket): ambil pesan baru tiap ~4 detik dengan
 * ?after_id=. Pesan dari pasien otomatis ditandai terbaca oleh backend.
 */
export function ChatPanel({
  consultationId,
  canChat,
  onMeta,
  className,
}: {
  consultationId: number;
  /** Dari detail konsultasi; diperbarui juga oleh meta tiap polling */
  canChat: boolean;
  onMeta?: (meta: TeleMessagesMeta) => void;
  className?: string;
}) {
  const [messages, setMessages] = useState<TeleMessage[]>([]);
  const [loading, setLoading] = useState(true);
  const [chatOpen, setChatOpen] = useState(canChat);
  const [status, setStatus] = useState<TeleMessagesMeta["status"] | null>(null);
  const [body, setBody] = useState("");
  const [file, setFile] = useState<File | null>(null);
  const [sending, setSending] = useState(false);

  const lastId = useRef(0);
  const polling = useRef(false);
  const scrollRef = useRef<HTMLDivElement>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const onMetaRef = useRef(onMeta);
  onMetaRef.current = onMeta;

  useEffect(() => setChatOpen(canChat), [canChat]);

  const merge = useCallback((incoming: TeleMessage[]) => {
    if (incoming.length === 0) return;
    setMessages((prev) => {
      const seen = new Set(prev.map((m) => m.id));
      const next = [...prev, ...incoming.filter((m) => !seen.has(m.id))].sort((a, b) => a.id - b.id);
      return next;
    });
    lastId.current = Math.max(lastId.current, ...incoming.map((m) => m.id));
  }, []);

  const fetchNew = useCallback(async () => {
    if (polling.current) return;
    polling.current = true;
    try {
      const res = await telemedicineService.getMessages(consultationId, lastId.current || undefined);
      merge(res.data);
      // Pesan pasien baru ikut ditandai terbaca → perbarui lencana menu
      if (res.data.some((m) => m.sender_type === "patient" && !m.is_read)) notifyTelemedicineChanged();
      setChatOpen(res.meta.can_chat);
      setStatus(res.meta.status);
      onMetaRef.current?.(res.meta);
    } catch {
      // diam: polling berikutnya mencoba lagi
    } finally {
      polling.current = false;
      setLoading(false);
    }
  }, [consultationId, merge]);

  useEffect(() => {
    lastId.current = 0;
    setMessages([]);
    setLoading(true);
    fetchNew();
    const t = setInterval(() => {
      if (document.visibilityState === "visible") fetchNew();
    }, POLL_MS);
    return () => clearInterval(t);
  }, [fetchNew]);

  // Gulir ke pesan terbaru
  useEffect(() => {
    const el = scrollRef.current;
    if (el) el.scrollTo({ top: el.scrollHeight, behavior: "smooth" });
  }, [messages.length]);

  const pickFile = (f: File | undefined) => {
    if (!f) return;
    if (!ACCEPT.split(",").includes(f.type)) {
      toast.error("Lampiran harus gambar (JPG/PNG/WEBP) atau PDF");
      return;
    }
    if (f.size > MAX_FILE_BYTES) {
      toast.error("Ukuran lampiran maksimal 5 MB");
      return;
    }
    setFile(f);
  };

  const send = async () => {
    const text = body.trim();
    if (!text && !file) return;
    setSending(true);
    try {
      const res = await telemedicineService.sendMessage(consultationId, { body: text || undefined, attachment: file });
      merge([res.data]);
      setBody("");
      setFile(null);
      if (fileRef.current) fileRef.current.value = "";
    } catch (e) {
      toast.error("Pesan gagal dikirim", { description: getApiErrorMessage(e) });
    } finally {
      setSending(false);
    }
  };

  return (
    <Card className={cn("flex min-h-0 flex-col", className)}>
      <CardHeader className="pb-3">
        <CardTitle className="flex items-center gap-2 text-lg">
          <MessageSquare className="h-5 w-5 text-primary" />
          Chat Pasien
        </CardTitle>
      </CardHeader>
      <CardContent className="flex min-h-0 flex-1 flex-col gap-3">
        <div
          ref={scrollRef}
          className="min-h-[280px] flex-1 space-y-2 overflow-y-auto rounded-xl border bg-muted/20 p-3"
          aria-live="polite"
        >
          {loading ? (
            <div className="flex h-full items-center justify-center py-10">
              <Loader2 className="h-5 w-5 animate-spin text-primary" />
            </div>
          ) : messages.length === 0 ? (
            <p className="py-10 text-center text-sm text-muted-foreground">Belum ada pesan.</p>
          ) : (
            messages.map((m, i) => {
              const showDay = i === 0 || dayOf(messages[i - 1].created_at) !== dayOf(m.created_at);
              return (
                <div key={m.id}>
                  {showDay && (
                    <p className="my-2 text-center text-[11px] font-medium text-muted-foreground">
                      {dayOf(m.created_at)}
                    </p>
                  )}
                  <MessageBubble message={m} consultationId={consultationId} />
                </div>
              );
            })
          )}
        </div>

        {chatOpen ? (
          <div className="space-y-2">
            {file && (
              <div className="flex items-center justify-between gap-2 rounded-lg border bg-muted/40 px-3 py-2 text-sm">
                <span className="flex min-w-0 items-center gap-2">
                  {file.type === "application/pdf" ? (
                    <FileText className="h-4 w-4 shrink-0 text-primary" />
                  ) : (
                    <ImageIcon className="h-4 w-4 shrink-0 text-primary" />
                  )}
                  <span className="truncate">{file.name}</span>
                </span>
                <Button
                  size="icon"
                  variant="ghost"
                  className="h-6 w-6"
                  aria-label="Hapus lampiran"
                  onClick={() => {
                    setFile(null);
                    if (fileRef.current) fileRef.current.value = "";
                  }}
                >
                  <X className="h-3.5 w-3.5" />
                </Button>
              </div>
            )}
            <div className="flex items-end gap-2">
              <input
                ref={fileRef}
                type="file"
                accept={ACCEPT}
                className="hidden"
                onChange={(e) => pickFile(e.target.files?.[0])}
              />
              <Button
                type="button"
                variant="outline"
                size="icon"
                aria-label="Lampirkan gambar/PDF"
                title="Lampirkan gambar/PDF (maks. 5 MB)"
                onClick={() => fileRef.current?.click()}
                disabled={sending}
              >
                <Paperclip className="h-4 w-4" />
              </Button>
              <Textarea
                rows={1}
                className="max-h-32 min-h-[40px] flex-1 resize-none"
                placeholder="Tulis pesan…"
                title="Enter untuk kirim, Shift+Enter untuk baris baru"
                value={body}
                onChange={(e) => setBody(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) {
                    e.preventDefault();
                    send();
                  }
                }}
                disabled={sending}
                maxLength={4000}
              />
              <Button
                type="button"
                size="icon"
                aria-label="Kirim"
                onClick={send}
                disabled={sending || (!body.trim() && !file)}
              >
                {sending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}
              </Button>
            </div>
          </div>
        ) : (
          <p className="rounded-lg bg-muted/50 p-2.5 text-center text-xs text-muted-foreground">
            {status === "completed"
              ? "Konsultasi selesai — chat hanya-baca."
              : status === "cancelled" || status === "expired"
                ? "Konsultasi tidak aktif — chat hanya-baca."
                : "Chat terbuka setelah pembayaran dikonfirmasi dan sampai konsultasi selesai."}
          </p>
        )}
      </CardContent>
    </Card>
  );
}

function MessageBubble({ message: m, consultationId }: { message: TeleMessage; consultationId: number }) {
  if (m.sender_type === "system") {
    return (
      <div className="my-2 flex justify-center">
        <p className="max-w-[90%] rounded-full bg-muted px-3 py-1 text-center text-xs text-muted-foreground">
          {m.body} · {timeOf(m.created_at)}
        </p>
      </div>
    );
  }

  const mine = m.sender_type !== "patient";
  return (
    <div className={cn("flex", mine ? "justify-end" : "justify-start")}>
      <div
        className={cn(
          "max-w-[85%] rounded-2xl px-3 py-2 text-sm shadow-sm sm:max-w-[75%]",
          mine ? "rounded-br-md bg-primary text-primary-foreground" : "rounded-bl-md border bg-card",
        )}
      >
        <p className={cn("mb-0.5 text-[11px] font-semibold", mine ? "text-primary-foreground/80" : "text-primary")}>
          {m.sender_name ?? (mine ? "Klinik" : "Pasien")}
          {m.sender_type === "staff" && " (staf)"}
        </p>
        {m.has_attachment && (
          <Attachment consultationId={consultationId} message={m} mine={mine} />
        )}
        {m.body && <p className="whitespace-pre-wrap break-words">{m.body}</p>}
        <p
          className={cn(
            "mt-1 flex items-center justify-end gap-1 text-[10px]",
            mine ? "text-primary-foreground/70" : "text-muted-foreground",
          )}
        >
          {timeOf(m.created_at)}
        </p>
      </div>
    </div>
  );
}

/** Lampiran butuh header Authorization → diambil sebagai blob. */
function Attachment({
  consultationId,
  message,
  mine,
}: {
  consultationId: number;
  message: TeleMessage;
  mine: boolean;
}) {
  const isImage = (message.attachment_mime ?? "").startsWith("image/");
  const [src, setSrc] = useState<string | null>(null);
  const [failed, setFailed] = useState(false);
  const [downloading, setDownloading] = useState(false);

  useEffect(() => {
    if (!isImage) return;
    let url: string | null = null;
    let cancelled = false;
    telemedicineService
      .getAttachment(consultationId, message.id)
      .then((r) => {
        url = r.url;
        if (cancelled) URL.revokeObjectURL(r.url);
        else setSrc(r.url);
      })
      .catch(() => !cancelled && setFailed(true));
    return () => {
      cancelled = true;
      if (url) URL.revokeObjectURL(url);
    };
  }, [consultationId, message.id, isImage]);

  const download = async () => {
    setDownloading(true);
    try {
      const r = await telemedicineService.getAttachment(consultationId, message.id);
      const a = document.createElement("a");
      a.href = r.url;
      a.download = `lampiran-${message.id}.${r.type === "application/pdf" ? "pdf" : "bin"}`;
      a.target = "_blank";
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(r.url), 60_000);
    } catch (e) {
      toast.error("Gagal mengunduh lampiran", { description: getApiErrorMessage(e) });
    } finally {
      setDownloading(false);
    }
  };

  if (isImage) {
    if (failed) return <p className="mb-1 text-xs italic opacity-80">Gambar gagal dimuat</p>;
    if (!src)
      return (
        <div className="mb-1 flex h-32 w-48 items-center justify-center rounded-lg bg-black/5">
          <Loader2 className="h-4 w-4 animate-spin" />
        </div>
      );
    return (
      <a href={src} target="_blank" rel="noopener noreferrer" className="mb-1 block" title="Buka ukuran penuh">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={src} alt="Lampiran" className="max-h-60 max-w-full rounded-lg object-contain" />
      </a>
    );
  }

  return (
    <button
      type="button"
      onClick={download}
      disabled={downloading}
      className={cn(
        "mb-1 flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-left text-xs font-medium",
        mine ? "bg-primary-foreground/15 hover:bg-primary-foreground/25" : "bg-muted hover:bg-muted/70",
      )}
    >
      <FileText className="h-4 w-4 shrink-0" />
      <span className="flex-1 truncate">Dokumen PDF</span>
      {downloading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Download className="h-4 w-4" />}
    </button>
  );
}
