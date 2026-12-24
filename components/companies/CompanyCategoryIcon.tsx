import {
  Aperture, AudioLines, Boxes, Building2, Camera, Car, Clapperboard, Cross,
  Drama, Film, Flame, GraduationCap, Spotlight, MapPin, Music, Paintbrush,
  Palette, PawPrint, Drone, Scissors, Shirt, Sparkles, Sun, Truck, Users,
  Utensils, Video, Wrench, type LucideIcon,
} from "lucide-react";

// IDs stay the same across languages. A service can have several translated aliases.
const icons: Record<string, LucideIcon> = {
  kameraverleih: Video, lichtverleih: Spotlight, tonverleih: AudioLines, tonstudio: AudioLines,
  "grip-verleih": Wrench, "rigging-service": Wrench, "rigging-schulung": GraduationCap,
  "stunt-service": Flame, "sfx-pyrotechnik": Sparkles, "location-agentur": MapPin,
  fahrzeugverleih: Car, filmproduktion: Clapperboard, produktionsservice: Clapperboard,
  postproduktion: Film, schnittstudio: Scissors, "color-grading": Palette,
  "casting-agentur": Drama, "talent-agentur": Users, "film-tv-studio": Aperture,
  fotostudio: Camera, drohnen: Drone, musikproduktion: Music,
  "vfx-studio": Sparkles, "virtual-production": Sparkles, "motion-design": Paintbrush,
  "concept-art": Paintbrush, animationsstudio: Paintbrush, kostumfundus: Shirt,
  requisite: Boxes, "setbau-dekorbau": Wrench, produktionslogistik: Truck,
  transportservice: Truck, "catering-setverpflegung": Utensils, tiervermittlung: PawPrint,
  "sanitaetsdienst-brandschutz": Cross, "mobile-setversorgung": Sun,
};

export function CompanyCategoryIcon({ id }: { id: string }) {
  const Icon = icons[id] ?? Building2;
  return <Icon size={20} strokeWidth={1.8} aria-hidden="true" />;
}
