import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { departments } from "./departments.ts";
import { CATERING_COMPANY_CATEGORY } from "./catering-taxonomy.ts";
import {
  buildQuickStartScreens,
  createQuickStartIntentData,
  findQuickStartRoles,
  getQuickStartDepartments,
  getQuickStartIntroIntents,
  getQuickStartProfileTypes,
  getQuickStartProfileTypesForRoles,
  normalizeQuickStartDraft,
  QUICK_START_CATEGORIES,
  QUICK_START_INTENTS,
  QUICK_START_SCREENS,
  START_QUICK_START_DRAFT,
  validateQuickStartDraft,
  validateQuickStartScreen,
  validateQuickStartIntentDetails,
  quickStartDetailIssues,
  withoutEmptySetupLocations,
} from "./quick-start-flow.ts";

function withIntent(intent) {
  return { ...START_QUICK_START_DRAFT, name: "Mara Muster", intents: [intent], activeIntent: intent, sections: { [intent]: createQuickStartIntentData() } };
}

test("personal and mixed setup keep six named steps; company-only setup omits the personal location", () => {
  assert.equal(START_QUICK_START_DRAFT.version, 3);
  assert.equal(START_QUICK_START_DRAFT.step, "name");
  assert.deepEqual(buildQuickStartScreens(withIntent("company")).map(({id})=>id), ["name","goals","details","intro","review"]);
  assert.deepEqual(QUICK_START_SCREENS, ["name", "goals", "location", "details", "intro", "review"]);
  for (const intents of [[], ["search"], ["crew"], ["talent", "search"], ["location", "equipment", "company"], [...QUICK_START_INTENTS]]) {
    assert.deepEqual(buildQuickStartScreens({ ...START_QUICK_START_DRAFT, intents }).map(({ id }) => id), [...QUICK_START_SCREENS]);
  }
});

test("normalization preserves in-progress values while migrating older drafts to six steps", () => {
  const old = normalizeQuickStartDraft({ version: 2, step: "location-details", intents: ["location", "crew"], name: "Mara", personCity: "Berlin", sections: { location: { ...createQuickStartIntentData(), category: "Wohnen", title: "Altbau" }, crew: { ...createQuickStartIntentData(), departmentIds: ["kamera"], roles: [{ departmentId: "kamera", role: "A-Kamera Operator" }] } } });
  assert.equal(old.version, 3);
  assert.equal(old.step, "details");
  assert.equal(old.activeIntent, "location");
  assert.equal(old.name, "Mara");
  assert.equal(old.personCity, "Berlin");
  assert.equal(old.sections.location?.title, "Altbau");
  assert.equal(old.sections.crew?.roles[0]?.role, "A-Kamera Operator");
  const legacy = normalizeQuickStartDraft({ step: 2, intent: "location", name: "Lena", city: "Köln", category: "Wohnen", title: "Loft" });
  assert.equal(legacy.name, "Lena");
  assert.equal(legacy.sections.location?.city, "Köln");
  assert.equal(legacy.sections.location?.title, "Loft");
});

test("all supported departments, activities, and company categories remain available", () => {
  assert.deepEqual(getQuickStartDepartments().map(({ id }) => id), departments.filter((item) => item.id !== "cast" && item.roles.length > 0).map(({ id }) => id));
  assert.ok(getQuickStartDepartments().some((item) => item.id === "grip"));
  assert.ok(QUICK_START_CATEGORIES.company.some((item) => item.value === CATERING_COMPANY_CATEGORY.id));
  assert.ok(QUICK_START_CATEGORIES.location.some((item) => item.value === "Wohnen"));
  assert.ok(QUICK_START_CATEGORIES.equipment.some((item) => item.value === "Kameraequipment"));
  assert.ok(QUICK_START_INTENTS.includes("talent"));
});

test("optional step five shows a single personal profile panel and then each selected offer", () => {
  assert.deepEqual(getQuickStartIntroIntents(["crew", "talent", "location", "company", "search"]), ["crew", "location", "company"]);
  assert.deepEqual(getQuickStartIntroIntents(["talent", "equipment"]), ["talent", "equipment"]);
  assert.deepEqual(getQuickStartIntroIntents(["search"]), []);
});

test("occupation search includes synonyms and selects the correct department", () => {
  assert.ok(findQuickStartRoles("Key Grip").some((item) => item.departmentId === "grip"));
  assert.ok(findQuickStartRoles("Dolly Grip", 10, ["grip"]).some((item) => item.departmentId === "grip"));
  assert.equal(findQuickStartRoles("Model", 10, ["grip"]).length, 0);
  assert.ok(findQuickStartRoles("Schauspiel", 10, ["cast"]).some((item) => item.departmentId === "cast"));
  assert.ok(findQuickStartRoles("Caterer (Setbetreuung)").some((item) => item.departmentId === "catering-setverpflegung"));
  assert.ok(findQuickStartRoles("Craft Service", 10, ["catering-setverpflegung"]).length > 0);
});

test("multiple profile roles map to their matching profile types", () => {
  assert.ok(getQuickStartProfileTypes("cast", "Komparse").includes("extra"));
  assert.ok(getQuickStartProfileTypes("cast", "Model").includes("model"));
  assert.ok(getQuickStartProfileTypesForRoles([
    { departmentId: "cast", role: "Model" },
    { departmentId: "cast", role: "Komparse" },
    { departmentId: "kamera", role: "1st AC (Focus Puller)" },
  ]).includes("camera"));
  assert.ok(getQuickStartProfileTypesForRoles([
    { departmentId: "catering-setverpflegung", role: "Setkoch / Setköchin" },
    { departmentId: "catering-setverpflegung", role: "Craft Service" },
  ]).includes("production"));
});

test("each intent validates only the fields needed for that chosen path", () => {
  assert.equal(validateQuickStartScreen(START_QUICK_START_DRAFT, "name")?.field, "name");
  assert.equal(validateQuickStartScreen(withIntent("search"), "goals"), null);
  assert.equal(validateQuickStartScreen(withIntent("crew"), "location")?.field, "personCity");
  assert.equal(validateQuickStartIntentDetails(withIntent("crew"), "crew")?.field, "crew-roles");
  const crew = withIntent("crew");
  crew.sections.crew = { ...createQuickStartIntentData(), departmentIds: ["kamera"], roles: [{ departmentId: "kamera", role: "Kameraoperator/in" }] };
  assert.equal(validateQuickStartIntentDetails(crew, "crew"), null);
  assert.equal(validateQuickStartIntentDetails(withIntent("talent"), "talent")?.field, "talent-roles");
  const location = withIntent("location");
  location.sections.location = { ...createQuickStartIntentData(), category: "Wohnen", title: "Loft" };
  assert.equal(validateQuickStartIntentDetails(location, "location")?.field, "location-city");
  const company = withIntent("company");
  company.sections.company = { ...createQuickStartIntentData(), title: "Studio", city: "Berlin" };
  assert.equal(validateQuickStartIntentDetails(company, "company")?.field, "company-categories");
  assert.equal(validateQuickStartDraft({ ...withIntent("search"), name: "Sven" }), null);
});

test("setup review keeps new company visibility explicit and listings private", () => {
  const component = readFileSync(new URL("../components/ProfileSetupWizard.tsx", import.meta.url), "utf8");
  const listingsApi = readFileSync(new URL("../app/api/listings/route.ts", import.meta.url), "utf8");
  const companiesApi = readFileSync(new URL("../app/api/companies/route.ts", import.meta.url), "utf8");
  assert.match(component, /t\("stepCounter", \{current:currentIndex\+1,total:screens\.length\}\)/);
  assert.match(component, /draft: true/);
  assert.match(component, /t\("copy91"\)/);
  assert.match(component, /t\("copy96"\)/);
  assert.match(component, /activeIntroIndex < introIntents\.length - 1/);
  assert.match(component, /requestKeys\[intent\]/);
  assert.match(listingsApi, /onboarding_request_key/);
  assert.match(companiesApi, /onboarding_request_key\.replaceAll/);
  assert.match(companiesApi, /\.eq\("owner_user_id", userId\)/);
  assert.match(component, /categories: section\.categoryIds/);
  assert.match(component, /catering_details: section\.cateringDetails/);
});

test("unfinished setup resumes privately and completed searchers go to search", () => {
  const component = readFileSync(new URL("../components/ProfileSetupWizard.tsx", import.meta.url), "utf8");
  const dashboard = readFileSync(new URL("../app/dashboard/page.tsx", import.meta.url), "utf8");
  const shell = readFileSync(new URL("../components/AppChrome.tsx", import.meta.url), "utf8");
  assert.match(component, /saved\?\.quickStart && saved\.setupComplete !== true/);
  assert.match(component, /cache: "no-store"/);
  assert.match(component, /setupComplete/);
  assert.match(component, /redirectTo \|\| "\/search"/);
  assert.match(dashboard, /<SetupStatusNotice \/>/);
  assert.match(shell, /pathname\.startsWith\("\/profile-setup"\)/);
  assert.match(shell, /if \(guidedSetup\)/);
});

 test('a single starting goal replaces the selection but retains all saved sections and request keys', async () => {
 const {selectQuickStartIntent}=await import('./quick-start-flow.ts');
 const original={...withIntent('crew'),sections:{crew:{...createQuickStartIntentData(),departmentIds:['camera'],description:'Keep my draft'}},requestKeys:{profile:'stable-profile',location:'stable-location'}};
 const next=selectQuickStartIntent(original,'location');
 assert.deepEqual(next.intents,['location']);assert.equal(next.activeIntent,'location');assert.equal(next.sections.crew,original.sections.crew);assert.equal(next.requestKeys,original.requestKeys);assert.equal(next.sections.location.offerLater,true);
 assert.equal(selectQuickStartIntent(next,'location'),next);
 const back=selectQuickStartIntent(next,'crew');assert.deepEqual(back.intents,['crew']);assert.equal(back.sections.crew,original.sections.crew);assert.equal(back.sections.location,next.sections.location);assert.deepEqual(original.intents,['crew']);
 const search=selectQuickStartIntent(back,'search');assert.deepEqual(search.intents,['search']);assert.equal(search.sections.crew,original.sections.crew);
 });

test('inactive occupations stay recoverable and only active occupations require a main role', () => {
  const d = withIntent('company');
  Object.assign(d.sections.company, {title: 'Test studio', city: 'Berlin, DE', categoryIds: ['filmproduktion']});
  d.sections.crew = {...createQuickStartIntentData(), departmentIds: ['kamera'], roles: [
    {departmentId: 'kamera', role: 'A-Kamera Operator'}, {departmentId: 'kamera', role: '1st AC (Focus Puller)'},
  ]};
  d.personCity = 'Berlin';
  const restored = normalizeQuickStartDraft(d);
  assert.equal(validateQuickStartDraft(restored), null);
  assert.equal(validateQuickStartDraft({...restored, intents: ['company', 'crew']}).field, 'primaryOccupation');
  assert.equal(validateQuickStartDraft({...restored, intents: ['crew']}).field, 'primaryOccupation');
});

test('additional branches require city and country and distinguish labels, place IDs and kinds', () => {
  const d = withIntent('company');
  const first = {id: 'a', kind: 'branch', location: 'Berlin, DE', label: 'Studio', selectedCityId: 'geonames:2950159', mapVisible: false};
  const other = {...first, id: 'b'};
  Object.assign(d.sections.company, {title: 'Test studio', city: 'Berlin, DE', categoryIds: ['filmproduktion'],
    locationSettings: {version: 1, primary: {label: '', mapVisible: false}, additional: [first, other]}});
  const problem = patch => {
    Object.assign(other, first, {id: 'b'}, patch);
    return validateQuickStartIntentDetails(d, 'company', key => key)?.field;
  };
  assert.equal(problem({}), 'company-locations-1');
  assert.equal(problem({location: 'Berlin', selectedCityId: ''}), 'company-locations-1-country');
  assert.equal(problem({location: ', , DE', selectedCityId: ''}), 'company-locations-1');
  assert.equal(problem({label: 'Warehouse'}), undefined);
  assert.equal(problem({kind: 'work_area'}), undefined);
  assert.equal(problem({location: 'München, DE', selectedCityId: 'geonames:2867714'}), undefined);
});

test('switching to talent keeps the crew section but excludes its main and additional role', async () => {
  const { selectQuickStartIntent, activeQuickStartRoles } = await import('./quick-start-flow.ts');
  const d = withIntent('crew');
  d.personCity = 'Berlin';
  d.sections.crew.roles = ['A-Kamera Operator', '1st AC (Focus Puller)'].map(role => ({departmentId: 'kamera', role}));
  d.sections.talent = {...createQuickStartIntentData(), roles: [{departmentId: 'cast', role: 'Model'}]};
  [d.primaryOccupation, d.additionalOccupation] = d.sections.crew.roles.map(({role}) => ({departmentId: 'kamera', roleId: 'kamera/' + encodeURIComponent(role)}));
  const switched = selectQuickStartIntent(d, 'talent');
  for (const current of [switched, normalizeQuickStartDraft({...d, intents: ['talent'], activeIntent: 'talent'})]) {
    assert.equal(current.sections.crew.roles.length, 2);
    assert.deepEqual(activeQuickStartRoles(current), d.sections.talent.roles);
    assert.equal(current.additionalOccupation, null);
    assert.equal(validateQuickStartDraft(current), null);
  }
});

test("field feedback shows all missing details without making optional offers mandatory", () => {
  for (const intent of ["equipment","location","company"]) {
    const draft = withIntent(intent);
    const issues = quickStartDetailIssues(draft,intent);
    assert.deepEqual(issues.map(issue=>issue.field), intent === "company"
      ? ["company-title","company-city","company-categories"]
      : [intent+"-category",intent+"-title",intent+"-city"]);
    assert.deepEqual(issues[0],validateQuickStartIntentDetails(draft,intent));
    if (intent !== "company") {
      draft.sections[intent].offerLater = true;
      assert.deepEqual(quickStartDetailIssues(draft,intent),[]);
    }
  }
  const crew = withIntent("crew");
  assert.deepEqual(quickStartDetailIssues(crew,"crew").map(issue=>issue.field),["crew-roles"]);
  crew.careerStage = "student";
  assert.deepEqual(quickStartDetailIssues(crew,"crew").map(issue=>issue.field),["crew-departments"]);
  crew.sections.crew.departmentIds = ["kamera"];
  assert.deepEqual(quickStartDetailIssues(crew,"crew"),[]);
});

for (const intent of ['company','crew','talent','equipment','location']) {
  test(intent + ' ignores blank extra rows but validates partial and repeated places at their visible index', () => {
    const d = withIntent(intent);
    const company = intent === 'company';
    d.personCity = 'Berlin'; d.personCountry = 'DE';
    const empty = {id: 'a', kind: company ? 'branch' : 'base', label: '', selectedCityId: '', mapVisible: false, location: ''};
    const edit = {...empty, id:'b', location:', , '};
    const settings = {version: 1, primary: {label: '', mapVisible: false}, additional: [empty, edit]};
    if (company) Object.assign(d.sections.company, {title:'Studio',city:'Berlin, DE',categoryIds:['filmproduktion'],locationSettings:settings});
    else d.personLocationSettings=settings;
    const check = () => validateQuickStartScreen(d, company ? 'details' : 'location', intent);
    const clean = () => {
      const saved = withoutEmptySetupLocations(d);
      return company ? saved.sections.company.locationSettings : saved.personLocationSettings;
    };
    const prefix = (company ? 'company' : 'person') + '-locations-1';
    assert.equal(check(),null);
    assert.deepEqual(clean(),{...settings,additional:[]});
    assert.equal(settings.additional.length,2);
    if(company) {
      edit.label='Lager'; assert.equal(check().field,prefix+'-country'); assert.equal(clean().additional.length,1); edit.label='';
      edit.mapVisible=true; assert.equal(check().field,prefix+'-country'); edit.mapVisible=false;
    }
    edit.location=', , FR'; assert.equal(check().field,prefix);
    edit.location='FR'; assert.equal(check().field,prefix);
    edit.location='Paris'; assert.equal(check().field,prefix+'-country');
    edit.location='Paris, FR'; assert.equal(check(),null); assert.deepEqual(clean().additional,[edit]);
    empty.location='Paris, FR'; assert.equal(check().field,prefix);
  });
}
