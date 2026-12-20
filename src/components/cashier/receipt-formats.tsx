"use client";

/**
 * Format cetak kasir selain invoice A4: Kwitansi (A5 mendatar) dan Struk
 * printer thermal (58/80 mm). Semua gaya inline agar hasil cetak sama
 * dengan pratinjau.
 */
import type { CSSProperties } from "react";
import type { Invoice } from "@/types/medical-record";
import type { ClinicSetting } from "@/types/clinic-setting";
import { terbilangRupiah } from "@/lib/terbilang";

export type PrintFormat = "rincian" | "kwitansi" | "struk";
export type ThermalWidth = 58 | 80;

const rupiah = (n: number | string) =>
  new Intl.NumberFormat("id-ID", {
    style: "currency",
    currency: "IDR",
    minimumFractionDigits: 0,
  }).format(Number(n) || 0);

const angka = (n: number | string) =>
  new Intl.NumberFormat("id-ID", { minimumFractionDigits: 0 }).format(Number(n) || 0);

const tanggal = (d: string | null | undefined) =>
  d
    ? new Date(d).toLocaleDateString("id-ID", { day: "numeric", month: "long", year: "numeric" })
    : "";

const jam = (d: string | null | undefined) =>
  d ? new Date(d).toLocaleTimeString("id-ID", { hour: "2-digit", minute: "2-digit" }) : "";

/** CSS halaman untuk jendela cetak tiap format. */
export function pageCss(format: PrintFormat, width: ThermalWidth): string {
  if (format === "kwitansi") {
    return `@page { size: A5 landscape; margin: 8mm; } body { padding: 0 !important; }`;
  }
  if (format === "struk") {
    return `@page { size: ${width}mm auto; margin: 0; } html, body { width: ${width}mm; margin: 0 !important; padding: 0 !important; }`;
  }
  return "";
}

function purposeText(invoice: Invoice): string {
  const unit = invoice.admission
    ? "Rawat Inap"
    : invoice.medical_record?.department?.name || "";
  const head = `Biaya pelayanan kesehatan${unit ? ` ${unit}` : ""}`;
  const names = (invoice.items || []).map((i) => i.item_name);
  if (!names.length) return head;
  const shown = names.slice(0, 4).join(", ");
  const more = names.length > 4 ? ` dan ${names.length - 4} item lainnya` : "";
  return `${head}: ${shown}${more}`;
}

/* ------------------------------------------------------------------ */
/* Kwitansi                                                            */
/* ------------------------------------------------------------------ */

export function KwitansiDoc({
  invoice,
  settings,
}: {
  invoice: Invoice;
  settings: ClinicSetting | null;
}) {
  const isPaid = invoice.payment_status === "paid";
  const amount = Number(invoice.total_amount) || 0;
  const payer = invoice.patient?.name || "-";
  const place = settings?.city || "";
  const date = tanggal(invoice.payment_date || invoice.created_at);
  const contact = [settings?.phone && `Telp. ${settings.phone}`, settings?.email]
    .filter(Boolean)
    .join(" · ");
  const address = [settings?.address, settings?.city].filter(Boolean).join(", ");

  const row: CSSProperties = { display: "flex", alignItems: "flex-start", gap: 8, padding: "7px 0" };
  const label: CSSProperties = { width: 150, flexShrink: 0, color: "#475569" };
  const value: CSSProperties = {
    flex: 1,
    borderBottom: "1px dotted #94a3b8",
    paddingBottom: 3,
    fontWeight: 600,
    color: "#0f172a",
  };

  return (
    <div
      style={{
        fontFamily: "'Segoe UI', Tahoma, Arial, sans-serif",
        fontSize: "10.5pt",
        color: "#1e293b",
        border: "2px solid #1e40af",
        borderRadius: 6,
        padding: "14px 20px",
        position: "relative",
        background: "#fff",
      }}
    >
      {/* Kop */}
      <div
        style={{
          display: "flex",
          alignItems: "center",
          gap: 12,
          borderBottom: "2px solid #1e40af",
          paddingBottom: 8,
          marginBottom: 10,
        }}
      >
        {settings?.logo_url && (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={settings.logo_url}
            alt=""
            style={{ width: 46, height: 46, objectFit: "contain" }}
          />
        )}
        <div style={{ flex: 1 }}>
          <div style={{ fontSize: "15pt", fontWeight: 700, color: "#1e40af" }}>
            {settings?.name || "KLINIK"}
          </div>
          {address && <div style={{ fontSize: "8.5pt", color: "#64748b" }}>{address}</div>}
          {contact && <div style={{ fontSize: "8.5pt", color: "#64748b" }}>{contact}</div>}
        </div>
        <div style={{ textAlign: "right" }}>
          <div style={{ fontSize: "20pt", fontWeight: 800, letterSpacing: 4, color: "#1e40af" }}>
            KWITANSI
          </div>
          <div style={{ fontSize: "9pt", color: "#64748b" }}>No. {invoice.invoice_number}</div>
        </div>
      </div>

      <div style={row}>
        <span style={label}>Telah terima dari</span>
        <span style={value}>
          {payer}
          {invoice.patient?.medical_record_number
            ? ` (No. RM ${invoice.patient.medical_record_number})`
            : ""}
        </span>
      </div>
      <div style={row}>
        <span style={label}>Uang sejumlah</span>
        <span
          style={{
            ...value,
            fontStyle: "italic",
            background: "#eff6ff",
            padding: "4px 8px",
            borderBottom: "none",
            borderRadius: 4,
          }}
        >
          {terbilangRupiah(amount)}
        </span>
      </div>
      <div style={row}>
        <span style={label}>Untuk pembayaran</span>
        <span style={{ ...value, fontWeight: 500 }}>{purposeText(invoice)}</span>
      </div>

      <div
        style={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "flex-end",
          marginTop: 14,
        }}
      >
        <div>
          <div
            style={{
              display: "inline-block",
              border: "2px solid #1e40af",
              borderRadius: 4,
              padding: "6px 16px",
              fontSize: "15pt",
              fontWeight: 800,
              color: "#1e40af",
              background: "#eff6ff",
            }}
          >
            {rupiah(amount)}
          </div>
          {isPaid && (
            <div style={{ fontSize: "8.5pt", color: "#64748b", marginTop: 6 }}>
              Dibayar {invoice.payment_method_label ? `via ${invoice.payment_method_label}` : ""}
              {invoice.payment_date ? ` · ${jam(invoice.payment_date)}` : ""}
            </div>
          )}
          {!isPaid && (
            <div style={{ marginTop: 6, color: "#b91c1c", fontWeight: 700, fontSize: "9pt" }}>
              BELUM LUNAS — kwitansi belum sah
            </div>
          )}
        </div>
        <div style={{ textAlign: "center", minWidth: 190 }}>
          <div style={{ fontSize: "9.5pt" }}>
            {place ? `${place}, ` : ""}
            {date}
          </div>
          <div style={{ fontSize: "9pt", color: "#64748b" }}>Penerima,</div>
          <div style={{ height: 52 }} />
          <div style={{ borderTop: "1px solid #334155", paddingTop: 3, fontWeight: 600 }}>
            {invoice.cashier?.name || "(.............................)"}
          </div>
        </div>
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Struk thermal                                                       */
/* ------------------------------------------------------------------ */

export function StrukDoc({
  invoice,
  settings,
  width,
}: {
  invoice: Invoice;
  settings: ClinicSetting | null;
  width: ThermalWidth;
}) {
  const narrow = width === 58;
  const isPaid = invoice.payment_status === "paid";
  const font = narrow ? "8pt" : "9pt";
  const line: CSSProperties = { borderTop: "1px dashed #000", margin: "4px 0" };
  const between: CSSProperties = { display: "flex", justifyContent: "space-between", gap: 6 };

  return (
    <div
      style={{
        width: `${width}mm`,
        boxSizing: "border-box",
        padding: narrow ? "2mm 2mm" : "3mm 4mm",
        fontFamily: "'Courier New', Consolas, monospace",
        fontSize: font,
        lineHeight: 1.35,
        color: "#000",
        background: "#fff",
      }}
    >
      <div style={{ textAlign: "center" }}>
        <div style={{ fontWeight: 700, fontSize: narrow ? "10pt" : "11pt" }}>
          {settings?.name || "KLINIK"}
        </div>
        {settings?.address && <div>{settings.address}</div>}
        {settings?.city && <div>{settings.city}</div>}
        {settings?.phone && <div>Telp. {settings.phone}</div>}
      </div>
      <div style={line} />
      <div style={between}>
        <span>No</span>
        <span>{invoice.invoice_number}</span>
      </div>
      <div style={between}>
        <span>Tgl</span>
        <span>
          {new Date(invoice.payment_date || invoice.created_at).toLocaleDateString("id-ID")}{" "}
          {jam(invoice.payment_date || invoice.created_at)}
        </span>
      </div>
      <div style={between}>
        <span>Pasien</span>
        <span style={{ textAlign: "right" }}>{invoice.patient?.name || "-"}</span>
      </div>
      {invoice.patient?.medical_record_number && (
        <div style={between}>
          <span>No. RM</span>
          <span>{invoice.patient.medical_record_number}</span>
        </div>
      )}
      <div style={line} />
      {(invoice.items || []).map((item) => (
        <div key={item.id} style={{ marginBottom: 2 }}>
          <div>{item.item_name}</div>
          <div style={between}>
            <span>
              {angka(item.quantity)} x {angka(item.unit_price)}
            </span>
            <span>{angka(item.total_price)}</span>
          </div>
        </div>
      ))}
      <div style={line} />
      <div style={between}>
        <span>Subtotal</span>
        <span>{angka(invoice.subtotal)}</span>
      </div>
      {Number(invoice.discount_amount) > 0 && (
        <div style={between}>
          <span>Diskon</span>
          <span>-{angka(invoice.discount_amount)}</span>
        </div>
      )}
      {Number(invoice.tax_amount) > 0 && (
        <div style={between}>
          <span>Pajak</span>
          <span>{angka(invoice.tax_amount)}</span>
        </div>
      )}
      <div style={{ ...between, fontWeight: 700, fontSize: narrow ? "9pt" : "10.5pt" }}>
        <span>TOTAL</span>
        <span>{rupiah(invoice.total_amount)}</span>
      </div>
      {isPaid ? (
        <>
          <div style={between}>
            <span>Bayar{invoice.payment_method_label ? ` (${invoice.payment_method_label})` : ""}</span>
            <span>{angka(invoice.paid_amount)}</span>
          </div>
          {Number(invoice.change_amount) > 0 && (
            <div style={between}>
              <span>Kembali</span>
              <span>{angka(invoice.change_amount)}</span>
            </div>
          )}
        </>
      ) : (
        <div style={{ textAlign: "center", fontWeight: 700, marginTop: 2 }}>** BELUM LUNAS **</div>
      )}
      <div style={line} />
      <div style={{ textAlign: "center" }}>
        {invoice.cashier?.name && <div>Kasir: {invoice.cashier.name}</div>}
        <div>Terima kasih, semoga lekas sembuh</div>
      </div>
    </div>
  );
}
