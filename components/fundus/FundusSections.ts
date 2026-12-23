import { Box, Camera, Shirt } from "lucide-react";
import { FUNDUS_FIELDS } from "@/lib/fundus";

export const sections = {
  costume: { Icon: Shirt, aspect: "aspect-[3/4]", color: "text-rose-400 [[data-theme=light]_&]:text-rose-700", fields: FUNDUS_FIELDS.costume,
    selected: "border-rose-400/70 bg-rose-400/10", grid: "lg:grid-cols-5" },
  props: { Icon: Box, aspect: "aspect-square", color: "text-violet-400 [[data-theme=light]_&]:text-violet-700", fields: FUNDUS_FIELDS.props,
    selected: "border-violet-400/70 bg-violet-400/10", grid: "lg:grid-cols-4" },
  equipment: { Icon: Camera, aspect: "aspect-[4/3]", color: "text-sky-400 [[data-theme=light]_&]:text-sky-700", fields: FUNDUS_FIELDS.equipment,
    selected: "border-sky-400/70 bg-sky-400/10", grid: "lg:grid-cols-3" },
} as const;
