"use client";

import { Orb } from "./Orb";
import { OrbCanvas } from "./OrbCanvas";
import { Orb2DFallback } from "./Orb2DFallback";
import { useWebGL } from "@/hooks/useWebGL";

// Side-by-side trinity (matches the Twins mockup): Best left, Present centre, Shadow right.
const POSITIONS = {
  best: [-2.7, 0.25, 0],
  present: [0, 0.25, 0],
  shadow: [2.7, 0.25, 0],
};

function weightOf(twins, twin) {
  return twins?.[twin]?.weight ?? 0.4; // inviting default before first synthesis
}
function momentumOf(twins, twin) {
  return twins?.[twin]?.momentum ?? 0;
}

/**
 * The three-orb constellation — Best / Present / Shadow side by side, breathing
 * on their own rhythms in a glowing cosmic field. WebGL-gated 2D fallback.
 */
export function OrbField({ twins, onSelect }) {
  const hasWebGL = useWebGL();
  if (!hasWebGL) {
    return <Orb2DFallback twins={twins} onSelect={onSelect} />;
  }
  return (
    <OrbCanvas cameraZ={8.6} fov={42}>
      {["best", "present", "shadow"].map((twin) => (
        <Orb
          key={twin}
          twin={twin}
          weight={weightOf(twins, twin)}
          momentum={momentumOf(twins, twin)}
          position={POSITIONS[twin]}
          interactive
          onSelect={onSelect}
        />
      ))}
    </OrbCanvas>
  );
}
