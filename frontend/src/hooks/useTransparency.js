import { useTransparencyStore } from "@/store/transparencyStore";

/** Convenience accessor for the global transparency drawer state. */
export function useTransparency() {
  const show = useTransparencyStore((s) => s.show);
  const record = useTransparencyStore((s) => s.record);
  const close = useTransparencyStore((s) => s.close);
  const toggle = useTransparencyStore((s) => s.toggle);
  const payload = useTransparencyStore((s) => s.payload);
  const events = useTransparencyStore((s) => s.events);
  const open = useTransparencyStore((s) => s.open);
  return { show, record, close, toggle, payload, events, open };
}
