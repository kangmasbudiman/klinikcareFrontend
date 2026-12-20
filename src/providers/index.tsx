"use client";

import { ThemeProvider } from "./theme-provider";
import { QueryProvider } from "./query-provider";
import { AuthProvider } from "./auth-provider";
import { ClinicSettingsProvider } from "./clinic-settings-provider";
import { ConfirmProvider } from "./confirm-provider";
import { Toaster } from "sonner";

export function Providers({ children }: { children: React.ReactNode }) {
  return (
    <ThemeProvider
      attribute="class"
      defaultTheme="light"
      enableSystem
      disableTransitionOnChange
    >
      <QueryProvider>
        <AuthProvider>
          <ClinicSettingsProvider>
            <ConfirmProvider>
              {children}
              <Toaster position="top-right" richColors />
            </ConfirmProvider>
          </ClinicSettingsProvider>
        </AuthProvider>
      </QueryProvider>
    </ThemeProvider>
  );
}
