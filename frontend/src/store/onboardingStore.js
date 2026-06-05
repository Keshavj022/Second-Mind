import { create } from "zustand";
import { persist } from "zustand/middleware";

const EMPTY = {
  // Demographics is the first content step (after Welcome): basic identity facts.
  demographics: { name: "", dob: "", gender: "", occupation: "", location: "" },
  demographicsResult: null,
  personality: {}, // item_id -> 1..5
  personalityResult: null,
  values: {}, // value_name -> 1..7
  valuesResult: null,
  identity: { best: "", present: "", shadow: "" },
  mindMapId: null,
};

/** Wizard draft state, persisted so a refresh mid-onboarding doesn't lose progress. */
export const useOnboardingStore = create(
  persist(
    (set) => ({
      ...EMPTY,
      setDemographic: (field, value) =>
        set((s) => ({ demographics: { ...s.demographics, [field]: value } })),
      setDemographicsResult: (demographicsResult) => set({ demographicsResult }),
      setPersonalityAnswer: (itemId, value) =>
        set((s) => ({ personality: { ...s.personality, [itemId]: value } })),
      setPersonalityResult: (personalityResult) => set({ personalityResult }),
      setValue: (name, value) => set((s) => ({ values: { ...s.values, [name]: value } })),
      setValuesResult: (valuesResult) => set({ valuesResult }),
      setIdentity: (k, text) => set((s) => ({ identity: { ...s.identity, [k]: text } })),
      setMindMapId: (mindMapId) => set({ mindMapId }),
      reset: () => set({ ...EMPTY }),
    }),
    { name: "secondmind.onboarding.draft.v1" },
  ),
);
