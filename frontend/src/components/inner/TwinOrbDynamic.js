"use client";

import dynamic from "next/dynamic";

export const TwinOrbDynamic = dynamic(
  () => import("./TwinOrb").then((m) => m.TwinOrb),
  { ssr: false },
);
