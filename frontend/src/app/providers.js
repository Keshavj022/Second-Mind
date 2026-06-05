"use client";

import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { useState } from "react";
import { ApiError } from "@/api/client";
import { ThemeSync } from "@/components/shared/ThemeSync";
import { MotionSync } from "@/components/shared/MotionSync";

/**
 * One QueryClient for the app tree. Sensible defaults: short stale time, no refetch
 * on focus, no retry on 4xx. Created lazily in state so it survives Fast Refresh.
 */
export function Providers({ children }) {
  const [client] = useState(
    () =>
      new QueryClient({
        defaultOptions: {
          queries: {
            staleTime: 15_000,
            refetchOnWindowFocus: false,
            retry: (failureCount, error) => {
              if (error instanceof ApiError && error.status >= 400 && error.status < 500) {
                return false;
              }
              return failureCount < 2;
            },
          },
          mutations: { retry: false },
        },
      }),
  );

  return (
    <QueryClientProvider client={client}>
      <ThemeSync />
      <MotionSync>{children}</MotionSync>
    </QueryClientProvider>
  );
}
