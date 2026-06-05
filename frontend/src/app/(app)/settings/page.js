"use client";

import { useRouter } from "next/navigation";
import { LogOut } from "lucide-react";
import { useHealth } from "@/api/hooks/useHealth";
import { useMindMap } from "@/api/hooks/useOnboarding";
import { useUiStore } from "@/store/uiStore";
import { useOnboardingStore } from "@/store/onboardingStore";
import { useAuthStore, useCurrentAccount } from "@/store/authStore";
import { initialsOf } from "@/lib/auth";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { LoadingState } from "@/components/shared/LoadingState";
import { API_BASE } from "@/api/client";

function memberSince(iso) {
  if (!iso) return "—";
  try {
    return new Date(iso).toLocaleDateString(undefined, { year: "numeric", month: "long", day: "numeric" });
  } catch {
    return "—";
  }
}

export default function SettingsPage() {
  const router = useRouter();
  // Read the mind map passively from cache (AppShell is the single active fetcher). A second
  // *fetching* observer of this key thrashes into a refetch loop, so this one stays enabled:false.
  const { data: mindMap, isPending } = useMindMap({ enabled: false });
  const { data: health } = useHealth();
  const reducedMotion = useUiStore((s) => s.reducedMotionOverride);
  const setReducedMotion = useUiStore((s) => s.setReducedMotionOverride);
  const resetOnboarding = useOnboardingStore((s) => s.reset);
  const account = useCurrentAccount();
  const signOut = useAuthStore((s) => s.signOut);

  function handleSignOut() {
    signOut();
    router.replace("/login");
  }

  return (
    <div className="container-operator flex flex-col gap-6 py-8">
      <h1 className="text-heading font-medium text-ink">Settings</h1>

      {account && (
        <Card className="flex flex-col gap-4 p-5 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-4">
            <span
              className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full font-mono text-body font-medium text-void"
              style={{
                background: "linear-gradient(135deg, var(--best), var(--present) 70%, var(--shadow) 130%)",
                boxShadow: "0 0 18px -6px var(--present), inset 0 1px 0 rgba(255,255,255,0.4)",
              }}
            >
              {initialsOf(account.name, account.email)}
            </span>
            <div>
              <div className="font-display text-body-lg text-ink">{account.name}</div>
              <div className="font-mono text-caption text-ink-faint">{account.email}</div>
              <div className="mt-0.5 text-caption text-ink-ghost">
                Member since {memberSince(account.createdAt)}
              </div>
            </div>
          </div>
          <Button variant="danger" onClick={handleSignOut}>
            <LogOut size={15} />
            Sign out
          </Button>
        </Card>
      )}

      <Card className="p-5">
        <h2 className="mb-3 text-body font-medium text-ink">Profile</h2>
        {isPending ? (
          <LoadingState mode="operator" />
        ) : mindMap ? (
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            <div>
              <p className="mb-1 text-caption uppercase tracking-wide text-ink-faint">
                Personality (Big Five)
              </p>
              <ul className="space-y-1">
                {Object.entries(mindMap.personality).map(([trait, score]) => (
                  <li key={trait} className="flex items-center gap-2 text-caption">
                    <span className="w-44 capitalize text-ink-soft">{trait.replace(/_/g, " ")}</span>
                    <span className="h-1.5 flex-1 overflow-hidden rounded-full bg-veil">
                      <span
                        className="block h-full rounded-full bg-ink-soft"
                        style={{ width: `${score}%` }}
                      />
                    </span>
                    <span className="w-8 text-right tabular text-ink-faint">{Math.round(score)}</span>
                  </li>
                ))}
              </ul>
            </div>
            <div>
              <p className="mb-1 text-caption uppercase tracking-wide text-ink-faint">Top values</p>
              <ol className="space-y-1 text-caption text-ink-soft">
                {(mindMap.values ?? []).slice(0, 5).map((v) => (
                  <li key={v.value_name}>
                    {v.rank}. {v.value_name}
                  </li>
                ))}
              </ol>
              {mindMap.shadow_traits?.length > 0 && (
                <>
                  <p className="mb-1 mt-3 text-caption uppercase tracking-wide text-ink-faint">
                    Active shadow patterns
                  </p>
                  <ul className="space-y-1 text-caption text-ink-faint">
                    {mindMap.shadow_traits.map((s) => (
                      <li key={s}>{s.split(":").slice(2).join(":") || s}</li>
                    ))}
                  </ul>
                </>
              )}
            </div>
          </div>
        ) : (
          <p className="text-caption text-ink-faint">No mind map yet.</p>
        )}
      </Card>

      <Card className="p-5">
        <h2 className="mb-3 text-body font-medium text-ink">Preferences</h2>
        <label className="flex items-center gap-3 text-body text-ink-soft">
          <input
            type="checkbox"
            checked={reducedMotion}
            onChange={(e) => setReducedMotion(e.target.checked)}
            className="h-4 w-4 accent-[var(--best)]"
          />
          Reduce motion (halts orb breathing, particles, message cycling)
        </label>
      </Card>

      <Card className="p-5">
        <h2 className="mb-3 text-body font-medium text-ink">Data &amp; backend</h2>
        <dl className="grid grid-cols-[auto_1fr] gap-x-6 gap-y-1 text-caption">
          <dt className="text-ink-faint">Backend</dt>
          <dd className="font-mono text-ink-soft">{API_BASE}</dd>
          <dt className="text-ink-faint">Status</dt>
          <dd className="text-ink-soft">{health?.status ?? "—"}</dd>
          <dt className="text-ink-faint">Database</dt>
          <dd className="text-ink-soft">{health?.database ? "connected" : "—"}</dd>
          <dt className="text-ink-faint">Coral session</dt>
          <dd className="text-ink-soft">{health?.coral_session ? "live" : "—"}</dd>
          <dt className="text-ink-faint">LLM</dt>
          <dd className="text-ink-soft">
            {health?.llm?.configured ? health.llm.provider : "not configured"}
          </dd>
        </dl>
        <p className="mt-3 text-caption text-ink-ghost">
          Local-first: all data lives in the backend&apos;s <span className="font-mono">data/</span>{" "}
          directory. To reset, stop the backend and delete that folder.
        </p>
      </Card>

      <Card className="flex items-center justify-between p-5">
        <div>
          <h2 className="text-body font-medium text-ink">Retake onboarding</h2>
          <p className="text-caption text-ink-faint">
            Clears the local wizard draft and walks you through the mind-map seeding again.
          </p>
        </div>
        <Button
          variant="outline"
          onClick={() => {
            resetOnboarding();
            router.push("/onboarding/welcome");
          }}
        >
          Retake
        </Button>
      </Card>
    </div>
  );
}
