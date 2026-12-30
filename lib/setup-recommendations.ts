import { COMPANY_DIRECTION_GROUPS } from "./company-directions";
import { getProfileTypesForDepartment } from "./departments";
import { occupationById, occupationId, readPrimaryOccupation, type OccupationOption } from "./primary-occupation";
import type { QuickStartDraft } from "./quick-start-flow";

export type SetupRecommendation = {
  id: "spotlight" | "projects" | "postJob" | "jobs" | "marketplace" | "fundus" | "catalog"
    | "locations" | "location" | "services" | "animals" | "schools" | "news";
  department?: string;
  area?: "costume" | "props" | "equipment";
  writer?: true;
  studio?: true;
};

const spotlight = { id: "spotlight" } as const;
const projects = { id: "projects" } as const;
const jobs = { id: "jobs" } as const;
const postJob = { id: "postJob" } as const;
const services = { id: "services", department: "dienstleistungen" } as const;
const equipment = { id: "fundus", area: "equipment" } as const;
const market = (department?: string): SetupRecommendation => department ? { id: "marketplace", department } : { id: "marketplace" };

// These are canonical catalogue roles, never localized job titles or free text.
const locationRoles = new Set([
  "Location Scout", "Location Scout (Zusatz)", "Assistant Location Scout", "Location Manager",
  "Assistant Location Manager", "Location Coordinator", "Motivaufnahmeleiter*in", "Motivaufnahmeleiter",
]);
const productionLeads = new Set([
  "Produktionsleiter (PL)", "Produktionsleiter*in (Sender)", "Produktionsleiter/in", "Herstellungsleiter (HL)",
  "Herstellungsleiter*in (Sender)", "Production Supervisor", "Head of Production (Sender)", "Head of Production (Studio/Network)",
]);
const transportRoles = new Set([
  "Transportation Coordinator", "Assistant Transportation Coordinator", "Transportation Captain", "Drivers Captain",
  "Produktionsfahrer*in", "Personal Driver", "Equipmentfahrer*in", "Fahrer (PKW / LKW)", "Motivfahrer",
]);

function personalPlan({ departmentId, label }: OccupationOption): SetupRecommendation[] {
  if (locationRoles.has(label)) return [{ id: "locations" }, projects];
  if (productionLeads.has(label)) return [postJob, projects];
  if (transportRoles.has(label)) return [market("fahrzeuge"), services];
  if (departmentId === "drehbuch" || label === "KI-Drehbuchautor/in" || label === "TV Autor*in" || label === "Copywriter") {
    return [{ id: "spotlight", writer: true }, projects];
  }
  switch (departmentId) {
    case "produktion": return [projects, postJob];
    case "regie": case "musik": case "ki": case "virtual": case "theater": return [spotlight, projects];
    case "cast": return getProfileTypesForDepartment(departmentId, [label]).includes("stunt")
      ? [spotlight, market("stunts")] : [spotlight, jobs];
    case "kamera": case "licht": case "grip": case "ton": return [market(departmentId), equipment];
    case "foto": return [market("kamera"), spotlight];
    case "kostuem": return [{ id: "fundus", area: "costume" }, market("kostuem")];
    case "art": return [{ id: "fundus", area: "props" }, market("requisiten")];
    case "maske": return [equipment, spotlight];
    case "post": return [spotlight, jobs];
    case "sfx": return [spotlight, market("sfx")];
    case "filmtiere-tiertraining": return [{ id: "animals" }, spotlight];
    case "catering-setverpflegung": return [services];
    case "sicherheit-sanitaetsdienst": return [services, jobs];
    case "set-logistik": return [market("produktion"), services];
    case "broadcast": case "veranstaltungstechnik": return [market(), equipment];
    case "redaktion": case "public-relations": case "social": return [spotlight, { id: "news" }];
    default: return [spotlight];
  }
}

const companyGroup = new Map<string, (typeof COMPANY_DIRECTION_GROUPS)[number]["id"]>(COMPANY_DIRECTION_GROUPS.flatMap(group =>
  group.categories.map(category => [category, group.id] as const)));
const rentalDepartments = new Map([
  ["lichtverleih", "licht"], ["kameraverleih", "kamera"], ["tonverleih", "ton"], ["grip-verleih", "grip"],
  ["fahrzeugverleih", "fahrzeuge"], ["kamerafahrzeuge", "fahrzeuge"], ["rigging-service", "grip"],
  ["video-assist", "video"], ["dit-datenservice", "video"], ["stromversorgung", "strom"],
  ["medizin-requisitenverleih", "requisiten"], ["drohnen", "kamera"],
]);

function companyPlan(category: string): SetupRecommendation[] {
  switch (category) {
    case "fotostudio": case "film-tv-studio": return [{ id: "location", studio: true }, spotlight];
    case "virtual-production": case "tonstudio": case "synchronstudio": case "castingstudio":
      return [{ id: "location", studio: true }, services];
    case "location-agentur": case "medizin-motivservice": return [{ id: "location" }, services];
    case "equipment-hersteller": return [market(), spotlight];
    case "kostumfundus": return [{ id: "catalog", area: "costume", department: "kostuem" }, market("kostuem")];
    case "requisite": return [{ id: "catalog", area: "props", department: "requisiten" }, market("requisiten")];
    case "casting-agentur": case "casting-kinder": case "komparsenagentur": return [postJob, spotlight];
    case "catering-setverpflegung": return [services, { id: "catalog", department: "catering" }];
  }
  switch (companyGroup.get(category)) {
    case "production": return [projects, postJob];
    case "rental": {
      const department = rentalDepartments.get(category);
      return [market(department), department ? { id: "catalog", department } : { id: "catalog" }];
    }
    case "animals": return [{ id: "animals" }, services];
    case "education": return [{ id: "schools" }, { id: "news" }];
    case "distribution": return [spotlight, { id: "news" }];
    case "other": return [spotlight];
    case undefined: return [];
    default: return [services, spotlight];
  }
}

// Combine the first choices before any second choices. If two areas point
// to the same form, only preselect a department when they agree.
function combine(plans: SetupRecommendation[][]): SetupRecommendation[] {
  const ordered = [...plans.map(plan => plan[0]), ...plans.map(plan => plan[1])];
  const result = new Map<SetupRecommendation["id"], SetupRecommendation>();
  for (const item of ordered) {
    if (!item) continue;
    const previous = result.get(item.id);
    if (!previous) result.set(item.id, { ...item });
    else {
      if (previous.department !== item.department) delete previous.department;
      if (previous.area !== item.area) delete previous.area;
      if (item.studio) previous.studio = true;
      if (previous.writer !== item.writer) delete previous.writer;
    }
  }
  return [...result.values()];
}

export function companyRecommendations(categories: readonly string[]): SetupRecommendation[] {
  return combine(categories.map(companyPlan)).slice(0, 2);
}

function personalRecommendations({ intents, sections, primaryOccupation }: QuickStartDraft): SetupRecommendation[] {
  const roles = intents.flatMap(intent => intent === "crew" || intent === "talent" ? sections[intent]?.roles ?? [] : []);
  const options = roles.map(({ departmentId, role }) => occupationById(occupationId(departmentId, role)));
  const primary = readPrimaryOccupation(primaryOccupation);
  if (primary && options.some(option => option?.roleId === primary.roleId)) return personalPlan(primary);
  if (primaryOccupation || !options.length || options.includes(null)) return [spotlight];

  // Older drafts can have several valid roles and no primary occupation.
  // Keep only suggestions common to all of them, independent of role order.
  const plans = options.flatMap(option => option ? [personalPlan(option)] : []);
  const common = combine(plans).filter(item => plans.every(plan => plan.some(other => other.id === item.id)));
  if (common.length > 1 && plans.some(plan => plan[0].id !== common[0].id)) return [spotlight];
  return common.length ? common : [spotlight];
}

export function setupRecommendations(finished: QuickStartDraft): SetupRecommendation[] {
  const { intents, completed, sections } = finished;
  const plans: SetupRecommendation[][] = [];
  if (completed.profile && intents.includes("location")) plans.push([{ id: "location" }]);
  if (completed.profile && intents.includes("equipment")) plans.push([market()]);
  if (completed.company && intents.includes("company")) plans.push(...(sections.company?.categoryIds ?? []).map(companyPlan));
  if (completed.profile && (intents.includes("crew") || intents.includes("talent"))) plans.push(personalRecommendations(finished));

  // The completion screen already presents saved offers with their real
  // submission status. Never invite the member to start the same offer again.
  const savedLocation = intents.includes("location") && completed.listings.location;
  const savedEquipment = intents.includes("equipment") && completed.listings.equipment;
  return combine(plans).filter(item => !(savedLocation && item.id === "location")
    && !(savedEquipment && item.id === "marketplace")).slice(0, 2);
}
