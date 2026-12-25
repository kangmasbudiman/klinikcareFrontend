"use client";

import { useState } from "react";
import { FileSignature } from "lucide-react";
import { Button, type ButtonProps } from "@/components/ui/button";
import { useAuth } from "@/providers/auth-provider";
import type { ResumeSource } from "@/services/resume.service";
import { ResumeDialog } from "./resume-dialog";

const ROLES = ["super_admin", "admin_klinik", "dokter", "perawat"];

/** Tombol "Resume Medis" + jendelanya. Tidak tampil untuk kasir dan apoteker. */
export function ResumeButton({ source, ...props }: { source: ResumeSource } & Omit<ButtonProps, "onClick">) {
  const { user } = useAuth();
  const [open, setOpen] = useState(false);
  if (!user || !ROLES.includes(user.role)) return null;

  return (
    <>
      <Button variant="outline" size="sm" {...props} onClick={() => setOpen(true)}>
        <FileSignature className="mr-1.5 h-4 w-4" />
        Resume Medis
      </Button>
      <ResumeDialog source={source} open={open} onOpenChange={setOpen} />
    </>
  );
}
