"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { useThought } from "@/api/hooks/useThoughts";
import { LoadingState } from "@/components/shared/LoadingState";
import { ErrorState } from "@/components/shared/ErrorState";
import { EmptyState } from "@/components/shared/EmptyState";
import { formatDateTime } from "@/lib/format";

export default function ThoughtDetailPage() {
  const params = useParams();
  const id = params?.id;
  const { data, isPending, isError, error, refetch } = useThought(id ?? "", Boolean(id));

  const notFound = (
    <EmptyState
      mode="inner"
      title="Thought not found"
      description="It may have been deleted."
    />
  );

  return (
    <div className="container-inner flex flex-col gap-6 py-8">
      <Link href="/thoughts" className="self-start text-caption text-ink-faint hover:text-ink-soft">
        <ArrowLeft size={14} className="mr-1 inline" /> all thoughts
      </Link>

      {!id ? (
        notFound
      ) : isPending ? (
        <LoadingState mode="inner" />
      ) : isError ? (
        <ErrorState error={error} onRetry={() => refetch()} />
      ) : data ? (
        <article className="flex flex-col gap-5">
          <p className="font-display text-display leading-relaxed text-ink">{data.content}</p>
          <div className="flex items-center gap-2 font-mono text-caption text-ink-faint">
            <span>{formatDateTime(data.created_at)}</span>
            {data.witness_only && <span className="text-ink-ghost">· witnessed in silence</span>}
            {data.mood_tag && <span>· {data.mood_tag}</span>}
          </div>
        </article>
      ) : (
        notFound
      )}
    </div>
  );
}
