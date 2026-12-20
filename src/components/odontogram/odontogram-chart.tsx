"use client";

import type { ToothState, ToothSurface } from "@/types/odontogram";
import {
  CONDITIONS,
  PERMANENT_LOWER,
  PERMANENT_UPPER,
  PRIMARY_LOWER,
  PRIMARY_UPPER,
  surfaceAt,
} from "./odontogram-config";

export interface ToothSelection {
  tooth: number;
  surfaces: ToothSurface[];
}

interface OdontogramChartProps {
  state: Record<string, ToothState>;
  selection?: ToothSelection | null;
  onSelectTooth?: (tooth: number) => void;
  onToggleSurface?: (tooth: number, surface: ToothSurface) => void;
  showPrimary?: boolean;
  /** Ukuran satu gigi (px). */
  size?: number;
}

type Pos = "top" | "bottom" | "left" | "right" | "center";

const SHAPES: Record<Pos, string> = {
  top: "2,2 42,2 30,14 14,14",
  bottom: "2,42 42,42 30,30 14,30",
  left: "2,2 14,14 14,30 2,42",
  right: "42,2 30,14 30,30 42,42",
  center: "14,14 30,14 30,30 14,30",
};

/**
 * Peta gigi FDI. Gambar dibuat dengan SVG + style inline supaya tetap utuh
 * saat disalin ke jendela cetak.
 */
export function OdontogramChart({
  state,
  selection,
  onSelectTooth,
  onToggleSurface,
  showPrimary = true,
  size = 40,
}: OdontogramChartProps) {
  const interactive = !!(onSelectTooth || onToggleSurface);

  const tooth = (t: number, numberOnTop: boolean) => {
    const st = state[String(t)];
    const whole = st?.condition ? CONDITIONS[st.condition] : null;
    const selected = selection?.tooth === t;
    const faded = st?.condition === "hilang" || st?.condition === "belum_erupsi";
    const cross = st?.condition === "hilang" || st?.condition === "perlu_cabut";

    const number = (
      <button
        type="button"
        onClick={() => onSelectTooth?.(t)}
        disabled={!onSelectTooth}
        title={onSelectTooth ? `Pilih seluruh gigi ${t}` : undefined}
        style={{
          display: "block",
          width: "100%",
          fontSize: 11,
          fontWeight: selected ? 700 : 500,
          lineHeight: "16px",
          textAlign: "center",
          color: selected ? "#2563eb" : "#475569",
          background: "transparent",
          border: 0,
          padding: 0,
          cursor: onSelectTooth ? "pointer" : "default",
        }}
      >
        {t}
      </button>
    );

    const code = (
      <div
        style={{
          height: 13,
          fontSize: 9,
          lineHeight: "13px",
          textAlign: "center",
          fontWeight: 600,
          color: whole?.color ?? "transparent",
        }}
      >
        {whole && st?.condition !== "sehat" ? whole.short : ""}
      </div>
    );

    return (
      <div key={t} style={{ width: size, flex: "0 0 auto" }}>
        {numberOnTop ? number : code}
        <svg
          viewBox="0 0 44 44"
          width={size}
          height={size}
          style={{ display: "block", opacity: faded ? 0.45 : 1 }}
          role="group"
          aria-label={`Gigi ${t}`}
        >
          {(Object.keys(SHAPES) as Pos[]).map((pos) => {
            const surface = surfaceAt(t, pos);
            const cond = st?.surfaces?.[surface];
            const isSel = selected && selection!.surfaces.includes(surface);
            return (
              <polygon
                key={pos}
                points={SHAPES[pos]}
                fill={isSel ? "#bfdbfe" : cond ? CONDITIONS[cond].color : "#ffffff"}
                stroke="#64748b"
                strokeWidth={1}
                style={{ cursor: onToggleSurface ? "pointer" : "default" }}
                onClick={() => onToggleSurface?.(t, surface)}
              >
                <title>{`Gigi ${t} – ${surface}${cond ? `: ${CONDITIONS[cond].label}` : ""}`}</title>
              </polygon>
            );
          })}
          {/* Tanda kondisi seluruh gigi */}
          {whole && st?.condition !== "sehat" && (
            <rect
              x={1}
              y={1}
              width={42}
              height={42}
              fill="none"
              stroke={whole.color}
              strokeWidth={st?.condition === "mahkota" ? 4 : 2.5}
              rx={st?.condition === "implan" ? 10 : 0}
              pointerEvents="none"
            />
          )}
          {cross && (
            <g stroke={whole?.color} strokeWidth={3} pointerEvents="none">
              <line x1={4} y1={4} x2={40} y2={40} />
              <line x1={40} y1={4} x2={4} y2={40} />
            </g>
          )}
          {st?.condition === "sisa_akar" && (
            <text x={22} y={31} textAnchor="middle" fontSize={24} fontWeight={700} fill={whole?.color} pointerEvents="none">
              √
            </text>
          )}
          {selected && (
            <rect x={0.5} y={0.5} width={43} height={43} fill="none" stroke="#2563eb" strokeWidth={2} pointerEvents="none" />
          )}
        </svg>
        {numberOnTop ? code : number}
      </div>
    );
  };

  const row = (teeth: number[], numberOnTop: boolean) => {
    const half = teeth.length / 2;
    return (
      <div style={{ display: "flex", justifyContent: "center", gap: 3 }}>
        {teeth.slice(0, half).map((t) => tooth(t, numberOnTop))}
        <div style={{ width: 2, background: "#cbd5e1", margin: "0 6px", flex: "0 0 auto" }} />
        {teeth.slice(half).map((t) => tooth(t, numberOnTop))}
      </div>
    );
  };

  return (
    <div style={{ overflowX: "auto" }}>
      <div
        style={{
          minWidth: 16 * (size + 3) + 20,
          display: "flex",
          flexDirection: "column",
          gap: 6,
          userSelect: interactive ? "none" : undefined,
        }}
      >
        {row(PERMANENT_UPPER, true)}
        {showPrimary && row(PRIMARY_UPPER, true)}
        <div style={{ borderTop: "1px dashed #cbd5e1", margin: "2px 0" }} />
        {showPrimary && row(PRIMARY_LOWER, false)}
        {row(PERMANENT_LOWER, false)}
      </div>
    </div>
  );
}

/** Keterangan warna/kode kondisi. */
export function OdontogramLegend() {
  return (
    <div style={{ display: "flex", flexWrap: "wrap", gap: "4px 14px", fontSize: 11, color: "#475569" }}>
      {Object.entries(CONDITIONS)
        .filter(([k]) => k !== "sehat")
        .map(([k, c]) => (
          <span key={k} style={{ display: "inline-flex", alignItems: "center", gap: 5 }}>
            <span
              style={{
                width: 11,
                height: 11,
                display: "inline-block",
                background: c.scope === "surface" ? c.color : "#fff",
                border: `2px solid ${c.color}`,
              }}
            />
            {c.short} – {c.label}
          </span>
        ))}
    </div>
  );
}
