import { stickerBatches } from "@/lib/ink/art/stickers";

export interface StickerCategoryMeta {
  id: keyof typeof stickerBatches;
  label: string;
  keys: string[];
}

const CATEGORY_LABELS: Record<keyof typeof stickerBatches, string> = {
  badgesStamps: "Stamps & Badges",
  statusPointers: "Status",
  facesCelebrate: "Celebrate",
  officeDesk: "Desk",
  natureAnimals: "Nature",
  foodDrink: "Fuel",
  spaceWeather: "Weather",
};

export function getStickerCategories(): StickerCategoryMeta[] {
  return (Object.keys(stickerBatches) as Array<keyof typeof stickerBatches>).map(
    (id) => ({
      id,
      label: CATEGORY_LABELS[id],
      keys: Object.keys(stickerBatches[id]),
    }),
  );
}

export const STAMP_PRESET_KEYS: string[] = [
  "stamp-approved",
  "stamp-draft",
  "stamp-urgent",
  "stamp-new",
  "stamp-received",
  "stamp-paid",
  "stamp-void",
  "stamp-member",
];

export function isStampPresetKey(key: string | undefined): boolean {
  if (!key) return false;
  return STAMP_PRESET_KEYS.includes(key) || key.startsWith("stamp-");
}
