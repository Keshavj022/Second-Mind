"use client";

import dynamic from "next/dynamic";

/** WebGL canvas must never SSR — load OrbField client-side only. */
export const OrbFieldDynamic = dynamic(
  () => import("./OrbField").then((m) => m.OrbField),
  { ssr: false },
);
