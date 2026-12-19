import { ClinicCodeGate } from "@/components/public/clinic-code-gate";

export default function PublicLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return <ClinicCodeGate>{children}</ClinicCodeGate>;
}
