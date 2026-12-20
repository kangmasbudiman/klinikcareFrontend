"use client";

import { useEffect, useState } from "react";
import { Check, Palette } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { cn } from "@/lib/utils";
import {
  THEME_PRESETS,
  applyThemePreset,
  getThemePreset,
  type ThemePresetId,
} from "@/lib/theme-presets";

export function ThemePresetPicker() {
  const [current, setCurrent] = useState<ThemePresetId | null>(null);

  useEffect(() => {
    setCurrent(getThemePreset());
  }, []);

  const choose = (id: ThemePresetId) => {
    applyThemePreset(id);
    setCurrent(id);
  };

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button
          variant="ghost"
          size="icon"
          className="h-8 w-8 rounded-full text-foreground/75 hover:bg-card hover:text-foreground hover:shadow-sm"
        >
          <Palette className="h-[18px] w-[18px]" />
          <span className="sr-only">Pilih tema warna</span>
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-64 p-2">
        <DropdownMenuLabel className="px-1.5">Template tema</DropdownMenuLabel>
        <DropdownMenuSeparator />
        <div className="grid grid-cols-3 gap-2 p-1">
          {THEME_PRESETS.map((preset) => {
            const active = preset.id === current;
            return (
              <button
                key={preset.id}
                type="button"
                onClick={() => choose(preset.id)}
                className={cn(
                  "flex flex-col items-center gap-1.5 rounded-xl border p-2 text-[11px] font-medium transition-colors hover:bg-muted",
                  active
                    ? "border-primary bg-primary/5 text-foreground"
                    : "border-transparent text-muted-foreground",
                )}
              >
                <span
                  className="flex h-8 w-8 items-center justify-center rounded-full shadow-sm ring-2 ring-white dark:ring-white/10"
                  style={{ background: preset.swatch }}
                >
                  {active && <Check className="h-4 w-4 text-white" />}
                </span>
                <span className="text-center leading-tight">{preset.name}</span>
              </button>
            );
          })}
        </div>
        <p className="px-1.5 pb-1 pt-2 text-[11px] text-muted-foreground">
          Tersimpan di browser ini. Mode terang/gelap diatur terpisah.
        </p>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
