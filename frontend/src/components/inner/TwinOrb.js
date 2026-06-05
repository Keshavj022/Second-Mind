"use client";

import { OrbCanvas } from "./OrbCanvas";
import { Orb } from "./Orb";

/** A single large centered orb (twin detail page + onboarding hero), its own canvas. */
export function TwinOrb({ twin, weight, momentum }) {
  return (
    <OrbCanvas cameraZ={4.4} fov={42} lookAtY={0.1}>
      <Orb twin={twin} weight={weight ?? 0.5} momentum={momentum ?? 0} position={[0, 0.1, 0]} />
    </OrbCanvas>
  );
}
