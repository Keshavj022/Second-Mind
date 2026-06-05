"use client";

import { useParams } from "next/navigation";
import { SynthesisView } from "@/components/operator/SynthesisView";

export default function SynthesisRunPage() {
  const params = useParams();
  return <SynthesisView runId={params?.run_id} />;
}
