"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  Activity,
  Boxes,
  Database,
  Home,
  MessageCircle,
  Orbit,
  PanelRightOpen,
  Settings as SettingsIcon,
  Sparkles,
  Telescope,
} from "lucide-react";
import { cn } from "@/lib/cn";
import { HealthIndicator } from "./HealthIndicator";
import { AccountMenu } from "./AccountMenu";
import { useTransparencyStore } from "@/store/transparencyStore";

const INNER_LINKS = [
  { to: "/", label: "Home", icon: Home, end: true },
  { to: "/twins", label: "Twins", icon: Orbit },
  { to: "/thoughts", label: "Thoughts", icon: Sparkles },
  { to: "/checkin", label: "Check-in", icon: MessageCircle },
];

const OPERATOR_LINKS = [
  { to: "/sources", label: "Sources", icon: Database },
  { to: "/synthesis", label: "Synthesis", icon: Activity },
  { to: "/inspector", label: "Inspector", icon: Telescope },
  { to: "/settings", label: "Settings", icon: SettingsIcon },
];

function isActive(pathname, to, end) {
  if (end) return pathname === to;
  return pathname === to || pathname.startsWith(`${to}/`);
}

/**
 * One nav, adapts to which world the current route belongs to. Inner routes get the
 * contemplative nav; Operator routes get the dense dashboard nav. A single toggle crosses
 * between the two worlds.
 */
export function ModeAwareNav() {
  const pathname = usePathname();
  const router = useRouter();
  const show = useTransparencyStore((s) => s.show);

  const isOperator = OPERATOR_LINKS.some((l) => isActive(pathname, l.to, false));
  const links = isOperator ? OPERATOR_LINKS : INNER_LINKS;

  return (
    <nav
      className={cn(
        "sticky top-0 z-30 flex items-center justify-between gap-4 px-5 py-3",
        "border-b border-[color-mix(in_srgb,var(--ink)_8%,transparent)]",
        "bg-[color-mix(in_srgb,var(--void)_55%,transparent)] backdrop-blur-xl",
      )}
    >
      <div className="flex items-center gap-1">
        <Link href="/" className="mr-3 flex items-center gap-2">
          <span
            className="h-2.5 w-2.5 rounded-full"
            style={{ background: "var(--best)", boxShadow: "0 0 10px var(--best)" }}
            aria-hidden
          />
          <span className="font-display text-body-lg text-ink">Second Mind</span>
        </Link>

        {links.map(({ to, label, icon: Icon, end }) => (
          <Link
            key={to}
            href={to}
            aria-current={isActive(pathname, to, end) ? "page" : undefined}
            className={cn(
              "flex items-center gap-2 rounded-lg px-3 py-1.5 text-caption transition-colors",
              isActive(pathname, to, end)
                ? "bg-veil text-ink"
                : "text-ink-faint hover:bg-veil/60 hover:text-ink-soft",
            )}
          >
            <Icon size={15} />
            {label}
          </Link>
        ))}
      </div>

      <div className="flex items-center gap-3">
        <button
          onClick={() =>
            show({
              title: "Transparency",
              explanation:
                "The transparency drawer reveals the Coral SQL behind whatever's on screen. Open a twin or run a synthesis, then reopen this.",
            })
          }
          className="rounded-lg p-1.5 text-ink-faint transition-colors hover:bg-veil hover:text-ink"
          title="Open transparency drawer (?)"
          aria-label="Open transparency drawer"
        >
          <PanelRightOpen size={16} />
        </button>

        <button
          onClick={() => router.push(isOperator ? "/" : "/sources")}
          className="flex items-center gap-1.5 rounded-lg border border-mist px-2.5 py-1.5 text-caption text-ink-soft transition-colors hover:border-haze hover:text-ink"
          title={isOperator ? "Enter Inner mode" : "Enter Operator mode"}
        >
          {isOperator ? <Sparkles size={14} /> : <Boxes size={14} />}
          {isOperator ? "Inner" : "Operator"}
        </button>

        <HealthIndicator />
        <AccountMenu />
      </div>
    </nav>
  );
}
