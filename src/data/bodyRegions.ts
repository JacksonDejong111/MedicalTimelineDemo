import type { BodyRegion } from "./types";

/** Human labels for every body region (used by the body map §2 + detail panel §5). */
export const BODY_REGION_LABEL: Record<BodyRegion, string> = {
  head: "Head",
  brain: "Brain",
  eyes: "Eyes",
  ears: "Ears",
  mouth_throat: "Mouth & Throat",
  neck: "Neck",
  chest_heart: "Chest & Heart",
  lungs: "Lungs",
  abdomen_stomach: "Abdomen & Stomach",
  liver: "Liver",
  kidneys: "Kidneys",
  back_spine: "Back & Spine",
  arms: "Arms",
  hands: "Hands",
  legs: "Legs",
  feet: "Feet",
  skin: "Skin",
  blood_systemic: "Blood & Systemic",
};

export const BODY_REGIONS: BodyRegion[] = Object.keys(BODY_REGION_LABEL) as BodyRegion[];
