import { AppShell } from "@/components/shared/AppShell";

/** All product pages (Inner + Operator) share the AppShell chrome + onboarding gate. */
export default function AppLayout({ children }) {
  return <AppShell>{children}</AppShell>;
}
