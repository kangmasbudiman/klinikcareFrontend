/**
 * Template warna aplikasi. Disimpan per browser; dipasang sebagai
 * atribut data-theme di <html> (lihat globals.css bagian "Template tema").
 */
export const THEME_PRESETS = [
  { id: "biru", name: "Biru Medis", swatch: "#3b82f6" },
  { id: "toska", name: "Toska", swatch: "#0ea5b7" },
  { id: "hijau", name: "Hijau Segar", swatch: "#16a34a" },
  { id: "ungu", name: "Ungu Lavender", swatch: "#8b5cf6" },
  { id: "rose", name: "Merah Muda", swatch: "#e11d48" },
  { id: "jingga", name: "Jingga", swatch: "#ea580c" },
] as const;

export type ThemePresetId = (typeof THEME_PRESETS)[number]["id"];

export const THEME_PRESET_KEY = "clinexa:theme-preset";
export const DEFAULT_THEME_PRESET: ThemePresetId = "biru";

export function isThemePreset(value: unknown): value is ThemePresetId {
  return THEME_PRESETS.some((p) => p.id === value);
}

export function getThemePreset(): ThemePresetId {
  if (typeof window === "undefined") return DEFAULT_THEME_PRESET;
  const saved = localStorage.getItem(THEME_PRESET_KEY);
  return isThemePreset(saved) ? saved : DEFAULT_THEME_PRESET;
}

export function applyThemePreset(id: ThemePresetId) {
  localStorage.setItem(THEME_PRESET_KEY, id);
  document.documentElement.dataset.theme = id;
}

/** Dipasang di <head> agar warna sudah benar sebelum halaman tampil (tanpa kedip). */
export const THEME_PRESET_SCRIPT = `try{var t=localStorage.getItem(${JSON.stringify(
  THEME_PRESET_KEY,
)});if(${JSON.stringify(THEME_PRESETS.map((p) => p.id))}.indexOf(t)>-1)document.documentElement.dataset.theme=t}catch(e){}`;
