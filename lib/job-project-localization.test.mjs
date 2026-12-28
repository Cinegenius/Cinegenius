import * as seriesApi from "./project-series.ts";
import * as projectPhaseApi from "./project-phase.ts";
import * as projectPhaseLabelsApi from "./project-phase-labels.ts";
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { runInNewContext } from "node:vm";
import ts from "typescript";
import { createTranslator } from "use-intl/core";
import * as projectLabels from "./project-type-labels.ts";
import * as jobMetadata from "./job-metadata.ts";
import * as projectCategories from "./project-category-filter.ts";
import * as projectBrowse from "./projects-browse.ts";
const { canonicalProjectCategoryId } = projectCategories;

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const require = createRequire(import.meta.url);
const jsx = require("react/jsx-runtime");
const locales = ["de", "en", "es", "it", "cs", "hu", "nl", "nl-BE", "sv"];
const messages = Object.fromEntries(locales.map(locale => [locale, JSON.parse(readFileSync(`${root}/messages/${locale}.json`, "utf8"))]));
const translator = (locale, namespace) => createTranslator({ locale, messages: messages[locale], namespace, onError(error) { throw error; } });
const compiled = new Map();
function code(relative) {
  if (!compiled.has(relative)) compiled.set(relative, ts.transpileModule(readFileSync(`${root}/${relative}`, "utf8"), {
    compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.CommonJS, jsx: ts.JsxEmit.ReactJSX },
  }).outputText);
  return compiled.get(relative);
}
const pureModules = new Map();
function pure(relative) {
  if (relative.endsWith(".json")) return { default: JSON.parse(readFileSync(`${root}/${relative}`, "utf8")) };
  if (!relative.endsWith(".ts")) relative += ".ts";
  if (pureModules.has(relative)) return pureModules.get(relative);
  const exports = {};
  pureModules.set(relative, exports);
  runInNewContext(code(relative), { exports, require(name) {
    if (name.startsWith("@/")) return pure(name.slice(2));
    if (name.startsWith(".")) return pure(resolve(root, dirname(relative), name).slice(root.length + 1));
    return require(name);
  } });
  return exports;
}
const { FILM_DEPARTMENTS } = pure("lib/filmRoles.ts");
const { taxonomyLabel } = pure("lib/departments.ts");
const directorRole = FILM_DEPARTMENTS.find(department => department.id === "regie").roles.find(role => role.id === "regisseur");

function elements(tree, predicate, found = []) {
  if (Array.isArray(tree)) tree.forEach(child => elements(child, predicate, found));
  else if (tree && typeof tree === "object") {
    if (predicate(tree)) found.push(tree);
    elements(tree.props?.children, predicate, found);
  }
  return found;
}
function text(tree) {
  if (tree == null || typeof tree === "boolean") return "";
  if (Array.isArray(tree)) return Array.from(tree, text).join("");
  return typeof tree === "object" ? text(tree.props?.children) : String(tree);
}
function links(tree, prefix) {
  return [...new Set(elements(tree, element => element.type === "test-link" && element.props.href.startsWith(prefix) && element.props.href !== "/projects/neu")
    .map(element => element.props.href.slice(prefix.length)))];
}
const controls = tree => elements(tree, element => element.type === "test-browse")[0].props;
const selects = tree => elements(tree, element => element.type === "test-select");

/** Real source components, persistent hook state and real ICU catalogs; every external I/O is mocked. */
function fixture(relative, initialProps, { locale = "de", view = {}, exportName = "default", extra = {} } = {}) {
  let activeLocale = locale, cursor = 0, dirty = false, effects = [], props = initialProps;
  const hooks = [], fields = new Map(Object.entries(view)), setters = new Map(), writes = [];
  const dependenciesEqual = (a, b) => Array.isArray(a) && Array.isArray(b) && a.length === b.length && b.every((value, index) => Object.is(value, a[index]));
  const react = {
    Suspense: "test-suspense",
    useState(initial) {
      const index = cursor++;
      if (!(index in hooks)) {
        hooks[index] = { value: typeof initial === "function" ? initial() : initial };
        hooks[index].set = next => {
          const value = typeof next === "function" ? next(hooks[index].value) : next;
          if (!Object.is(value, hooks[index].value)) { hooks[index].value = value; dirty = true; }
        };
      }
      return [hooks[index].value, hooks[index].set];
    },
    useRef(initial) { const index = cursor++; return hooks[index] ??= { current: initial }; },
    useMemo(callback, dependencies) {
      const index = cursor++;
      if (!dependenciesEqual(hooks[index]?.dependencies, dependencies)) hooks[index] = { dependencies: [...dependencies], value: callback() };
      return hooks[index].value;
    },
    useLayoutEffect() {},
    useEffect(callback, dependencies) {
      const index = cursor++;
      if (!dependenciesEqual(hooks[index]?.dependencies, dependencies)) { hooks[index] = { dependencies: dependencies && [...dependencies] }; effects.push(callback); }
    },
  };
  react.default = react;
  const viewState = (field, initial) => {
    if (!fields.has(field)) fields.set(field, typeof initial === "function" ? initial() : initial);
    if (!setters.has(field)) setters.set(field, next => {
      const value = typeof next === "function" ? next(fields.get(field)) : next;
      writes.push({ field, value });
      if (!Object.is(fields.get(field), value)) { fields.set(field, value); dirty = true; }
    });
    return [fields.get(field), setters.get(field)];
  };
  const imports = {
    "@/lib/project-series":seriesApi,"@/lib/project-phase":projectPhaseApi,"@/lib/project-phase-labels":projectPhaseLabelsApi,
    "@/lib/use-native-simple-app":{useNativeSimpleApp:()=>false,useNativeFilmjournal:()=>false},
    "./NativeProjectResults.module.css":{default:{}}, "@/components/BrowseSelect":{default:"fixture-select"},
    "@/components/ProjectPhaseBadge":{default:"phase-badge"},
    "@/lib/use-discovery-place-labels": { useDiscoveryPlaceLabels: () => (_kind, _value, fallback) => fallback },
    "@/lib/use-directory-map": { useDirectoryMap: (_scope, _key, rows) => ({ rows, bounds: null, setBounds() {} }) },
    "@/lib/use-native-browse-radius": { useNativeBrowseRadius: () => [null, () => {}] },
    "@/lib/browse-radius": pure("lib/browse-radius.ts"),
    "@/lib/use-project-pages": { useProjectPages: () => ({ page: null, loading: false, checking: false, error: false }) },
    "@/lib/i18n/locales": { appLocale: value => value },
    "@/lib/project-browse-memory": { setProjectRestore() {} },
    "@/lib/navigation-context": { viewRecord: () => ({ fields: {} }) },
    "@/components/NativeProjectBrowseMemory": { useProjectBrowseMemory: () => null, disableProjectAppHint() {} },

    react, "react/jsx-runtime": Object.fromEntries(Object.entries(jsx).map(([key,value]) => [key, key === "jsx" || key === "jsxs" ? (type, props, ...rest) => type === "test-ProjectBrowseResults" ? fixture("components/ProjectBrowseResults.tsx", props, { locale: activeLocale }).render() : value(type, props, ...rest) : value])),
    "next-intl": { useLocale: () => activeLocale, useTranslations: namespace => translator(activeLocale, namespace) },
    "next/navigation": { usePathname: () => "/projects", useRouter: () => ({ refresh() {}, push() {}, replace() {} }), useSearchParams: () => new URLSearchParams() },
    "next/link": { default: "test-link" },
    "lucide-react": new Proxy({}, { get: (_, name) => `test-icon-${String(name)}` }),
    "@clerk/nextjs": { useAuth: () => ({ userId: null, isLoaded: true }), useUser: () => ({ user: null, isLoaded: true }) },
    "@/lib/public-session": { useAuth: () => ({ userId: null, isLoaded: true }), useUser: () => ({ user: null, isLoaded: true }) },
    "@/lib/use-view-state": { useViewState: viewState },
    "@/lib/use-view-url": { useViewUrl() {} },
    "@/lib/use-form-router": { useFormRouter: () => ({ push() {}, refresh() {} }) },
    "@/lib/use-form-draft": { useFormDraft: () => ({ loaded: true }), useUnsavedForm() {} },
    "@/contexts/FormDraftContext": { useFormNavigation: () => ({ leave() {} }) },
    "@/lib/project-category-filter": projectCategories,
    "@/lib/projects-browse": projectBrowse,
    "@/lib/project-result-window": pure("lib/project-result-window.ts"),
    "@/lib/project-type-labels": projectLabels,
    "@/lib/job-metadata": jobMetadata,
    "@/lib/job-occupation": pure("lib/job-occupation.ts"),
    "@/lib/browse-geography": pure("lib/browse-geography.ts"),
    "@/lib/use-browse-geography": { useBrowseGeography: () => ({ preferred: null, key: "guest", setEnabled() {} }) },
    "@/lib/departments": pure("lib/departments.ts"),
    "@/lib/filmRoles": pure("lib/filmRoles.ts"),
    "@/lib/animal-taxonomy": pure("lib/animal-taxonomy.ts"),
    "@/lib/gripTaxonomy": pure("lib/gripTaxonomy.ts"),
    "@/lib/places/core": { countryName: code => code, placeOptions: () => [], browsePlaceOptions: () => [], UNASSIGNED_COUNTRY: 'unassigned', canonicalFilterValue: value => value, placeSearchMatches: () => false, matchesPlace: () => true, placeDisplay: (_row, value) => value },
    "@/lib/use-native-app-appearance": { useNativeAppAppearance: () => false },
    "./NativeProjectResults": { default: "test-native-project-results" },
    "@/components/ProjectBrowseResults": { default: "test-ProjectBrowseResults" },
    "@/components/DirectoryViewControls": { default: "test-directory-view-controls" },
    "@/components/app/NativeBrowseToolbar": { NativeBrowseQuickFilter: "test-native-quick-filter" },
    "@/components/MobileBrowseControls": { default: "test-browse", MobileFilterField: "test-field", MobileFilterSelect: "test-select" },
    ...extra,
  };
  const exports = {};
  runInNewContext(code(relative) + (exportName === "default" ? "" : `\nexports.testComponent = ${exportName};`), {
    exports, URL, URLSearchParams, queueMicrotask: callback => callback(),
    document: { addEventListener() {}, removeEventListener() {} },
    fetch() { assert.fail("Rendering must not call a live endpoint"); },
    require(name) {
      if (Object.hasOwn(imports, name)) return imports[name];
      if (name.startsWith("@/components/")) return { default: `test-${name.slice(14)}` };
      if (name.startsWith("@/lib/")) return new Proxy({}, { get: (_, key) => () => assert.fail(`Unexpected library call ${name}.${String(key)}`) });
      assert.fail(`Unexpected dependency ${name}`);
    },
  });
  return {
    fields, writes, setLocale(next) { activeLocale = next; }, setProps(next) { props = next; },
    render() {
      for (let pass = 0; pass < 20; pass++) {
        cursor = 0; dirty = false; effects = [];
        const tree = relative === "app/projects/ProjectsContent.tsx" ? exports.ProjectsBrowser(props) : exports[exportName === "default" ? "default" : "testComponent"](props);
        effects.forEach(effect => effect());
        if (!dirty) return tree;
      }
      assert.fail("Component state did not settle");
    },
  };
}

const job = (id, projectType, payType, extra = {}) => ({
  id, title: `Member title ${id}`, projectType: "Film", company: "Member company", location: "Member location",
  rate: "250 €", tags: [], urgent: false, isReal: true,
  description: `Rolle: Regisseur/in · Produktion: Member company · Typ: ${projectType} · Vergütung: ${payType}\n\nMember's original description / 42`,
  ...extra,
});
const jobs = [job("paid-short", "Kurzfilm", "Bezahlt"), job("paid-feature", "Spielfilm", "Paid"), job("deferred", "Kurzfilm", "Deferred Pay"), job("expenses", "Kurzfilm", "Spesen & Reise"), job("voluntary", "Kurzfilm", "Ehrenamtlich / Übung")];
const projects = [
  { id: "short", title: "Member title", year: 2026, type: "Kurzfilm", director: "Member director", poster_url: null, crew_count: 0 },
  { id: "feature", title: "Other member title", year: 2025, type: "Spielfilm", director: "Other director", poster_url: null, crew_count: 1 },
  { id: "custom", title: "Custom member title", year: 2024, type: "Member's own format / 42", director: "Member director", poster_url: null, crew_count: 0 },
];

for (const locale of locales) {
  test(`${locale}: real Jobs filters combine type and pay aliases, with native labels and unchanged IDs through a language switch`, () => {
    const before = JSON.stringify(jobs), browser = fixture("app/jobs/JobsContent.tsx", { serverJobs: jobs }, {
      locale, exportName: "JobsInner", view: { "jobs.activeType": "Kurzfilm", "jobs.payTypeFilter": "Paid" },
    });
    let tree = browser.render();
    assert.deepEqual(links(tree, "/jobs/"), ["paid-short"]);
    let mobile = selects(tree);
    assert.equal(mobile.find(select => select.props.value === "Kurzfilm").props.options.find(option => option.value === "Kurzfilm").label, translator(locale)("Ui.text_75b346d26e4973"));
    assert.equal(mobile.find(select => select.props.value === "Paid").props.options.find(option => option.value === "Paid").label, translator(locale)("Ui.text_057b27bdbc5519"));
    assert.equal(controls(tree).chips.find(chip => chip.id === "type").label, translator(locale)("Ui.text_75b346d26e4973"));
    assert.equal(controls(tree).chips.find(chip => chip.id === "pay").label, translator(locale)("Ui.text_057b27bdbc5519"));
    assert.ok(text(tree).includes(taxonomyLabel("Regisseur/in", translator(locale))));
    for (const [value, expected] of [["Kurzfilm", translator(locale)("Ui.text_75b346d26e4973")], ["Paid", translator(locale)("Ui.text_057b27bdbc5519")]]) {
      const sharedControls = selects(tree).filter(select => select.props.value === value);
      assert.equal(sharedControls.length, 1, "One filter panel serves desktop and mobile");
      for (const control of sharedControls) assert.equal(control.props.options.find(option => option.value === value).label, expected);
    }
    browser.setLocale(locale === "en" ? "hu" : "en");
    tree = browser.render();
    assert.deepEqual(links(tree, "/jobs/"), ["paid-short"]);
    assert.equal(browser.fields.get("jobs.activeType"), "Kurzfilm");
    assert.equal(browser.fields.get("jobs.payTypeFilter"), "Paid");
    controls(tree).onSortChange("rate-desc");
    tree = browser.render();
    assert.deepEqual(links(tree, "/jobs/"), ["paid-short"]);
    controls(tree).onReset();
    tree = browser.render();
    assert.deepEqual(links(tree, "/jobs/"), jobs.map(value => value.id));
    const nextLocale = locale === "en" ? "hu" : "en";
    controls(tree).onQueryChange(translator(nextLocale)("Ui.text_75b346d26e4973"));
    tree = browser.render();
    assert.deepEqual(links(tree, "/jobs/"), ["paid-short", "deferred", "expenses", "voluntary"]);
    controls(tree).onQueryChange(taxonomyLabel("Regisseur/in", translator(nextLocale)));
    assert.deepEqual(links(browser.render(), "/jobs/"), jobs.map(value => value.id));
    assert.equal(JSON.stringify(jobs), before);
  });

  test(`${locale}: Projects filter, all card views and chips localize known types while retaining custom member values`, () => {
    const before = JSON.stringify(projects), browser = fixture("app/projects/ProjectsContent.tsx", { projects }, { locale });
    let tree = browser.render();
    const typeSelect = selects(tree).find(select => select.props.options.some(option => option.value === "Kurzfilm"));
    assert.deepEqual(new Set(typeSelect.props.options.map(option => option.value)), new Set(projects.map(project => project.type)));
    const native = translator(locale)("Ui.text_75b346d26e4973");
    assert.equal(typeSelect.props.options.find(option => option.value === "Kurzfilm").label, native);
    assert.equal(typeSelect.props.options.find(option => option.value === projects[2].type).label, projects[2].type);
    typeSelect.props.onChange("Kurzfilm");
    tree = browser.render();
    assert.deepEqual(links(tree, "/projects/"), ["short"]);
    assert.equal(controls(tree).chips.find(chip => chip.id === "type").label, native);
    assert.ok(text(tree).includes(native));
    const sharedType = selects(tree).find(element => element.props.value === "Kurzfilm");
    assert.equal(sharedType.props.options.find(option => option.value === "Kurzfilm").label, native);
    elements(controls(tree).viewControls, element => element.type === "button" && element.props["aria-label"] === translator(locale)("Ui.text_2cc48b15f4ffeb"))[0].props.onClick();
    tree = browser.render();
    assert.equal(browser.fields.get("projects.view"), "grid");
    assert.ok(text(tree).includes(native));
    assert.deepEqual(links(tree, "/projects/"), ["short"]);
    browser.setLocale(locale === "en" ? "sv" : "en");
    tree = browser.render();
    assert.equal(browser.fields.get("projects.typeFilter"), "Kurzfilm");
    assert.deepEqual(links(tree, "/projects/"), ["short"]);
    controls(tree).onSortChange("title_asc");
    tree = browser.render();
    assert.deepEqual(links(tree, "/projects/"), ["short"]);
    controls(tree).onReset();
    tree = browser.render();
    assert.ok(text(tree).includes(projects[2].type));
    controls(tree).onQueryChange(projectLabels.projectTypeLabel("Kurzfilm", translator(locale === "en" ? "sv" : "en")));
    assert.deepEqual(links(browser.render(), "/projects/"), ["short"]);
    assert.equal(JSON.stringify(projects), before);
  });

  test(`${locale}: actual RoleDropdown searches native labels plus original aliases and emits the original stable role value`, () => {
    const selections = [], role = { ...directorRole, aliases: [...(directorRole.aliases ?? []), "Established role alias 42"] };
    const browser = fixture("app/inserat/page.tsx", { value: role.label, options: [role], onChange: value => selections.push(value) }, { locale, exportName: "RoleDropdown" });
    let tree = browser.render();
    const native = taxonomyLabel(role.label, translator(locale));
    assert.ok(text(tree).includes(native));
    elements(tree, element => element.type === "button" && element.props["aria-haspopup"] === "listbox")[0].props.onClick();
    for (const query of [native, role.label, role.labelEn, "Established role alias 42"]) {
      tree = browser.render();
      elements(tree, element => element.type === "input")[0].props.onChange({ target: { value: query } });
      tree = browser.render();
      const option = elements(tree, element => element.props?.role === "option")[0];
      assert.ok(option, `${locale}: query ${query}`);
      assert.equal(option.props["aria-selected"], true);
      assert.ok(text(option).includes(native));
    }
    browser.setLocale(locale === "en" ? "cs" : "en");
    tree = browser.render();
    elements(tree, element => element.type === "input")[0].props.onChange({ target: { value: "" } });
    tree = browser.render();
    elements(tree, element => element.props?.role === "option")[0].props.onClick();
    assert.deepEqual(selections, [role.label]);
    browser.setProps({ value: "Member's unlisted occupation", options: [role], onChange() {} });
    assert.ok(text(browser.render()).includes("Member's unlisted occupation"));
  });

  test(`${locale}: public JobDetail and ProjectDetail retain member copy and localize only curated format/pay facts`, () => {
    const detailJob = { ...jobs[0], company: "Untranslated member company", projectType: "Kurzfilm", payType: "Bezahlt", description: "Original member description / 42", union: "", shootDates: "", posted: "" };
    const jobBrowser = fixture("components/JobDetail.tsx", { job: detailJob }, { locale });
    const before = JSON.stringify(detailJob), tree = jobBrowser.render();
    assert.ok(text(tree).includes(translator(locale)("Ui.text_75b346d26e4973")));
    assert.ok(text(tree).includes(translator(locale)("Ui.text_057b27bdbc5519")));
    assert.ok(text(tree).includes(detailJob.company));
    assert.ok(text(tree).includes(detailJob.description));
    assert.equal(JSON.stringify(detailJob), before);
    const detailProject = { ...projects[0], description: "Original project description", created_by: "another-member", images: [], release_streaming: [], release_tv: [] };
    const projectBrowser = fixture("components/ProjectDetail.tsx", { project: detailProject, credits: [], festivals: [], currentUserId: null, myCredit: null }, { locale });
    let projectTree = projectBrowser.render();
    assert.ok(text(projectTree).includes(translator(locale)("Ui.text_75b346d26e4973")));
    elements(projectTree, element => element.type === "button" && text(element) === translator(locale)("nav.accountOverview"))[0].props.onClick();
    projectTree = projectBrowser.render();
    assert.ok(text(projectTree).includes(translator(locale)("Ui.text_75b346d26e4973")));
    assert.ok(text(projectTree).includes(detailProject.description));
    assert.equal(detailProject.type, "Kurzfilm");
  });

  test(`${locale}: unknown saved job formats and pay values remain visible, selectable and searchable verbatim`, () => {
    const custom = job("custom", "Member format / 42", "Member pay / 42");
    const before = JSON.stringify(custom);
    const browser = fixture("app/jobs/JobsContent.tsx", { serverJobs: [custom, ...jobs] }, {
      locale, exportName: "JobsInner", view: { "jobs.activeType": "Member format / 42", "jobs.payTypeFilter": "Member pay / 42" },
    });
    const tree = browser.render();
    assert.deepEqual(links(tree, "/jobs/"), ["custom"]);
    for (const value of ["Member format / 42", "Member pay / 42"]) {
      const select = selects(tree).find(select => select.props.value === value);
      assert.equal(select.props.options.find(option => option.value === value).label, value);
    }
    assert.ok(text(tree).includes("Member format / 42"));
    browser.setLocale(locale === "en" ? "hu" : "en");
    assert.deepEqual(links(browser.render(), "/jobs/"), ["custom"]);
    assert.equal(JSON.stringify(custom), before);
  });
}

for (const [filter, stored] of [["Paid", "Bezahlt"], ["Deferred", "Deferred Pay"], ["Expenses Only", "Spesen & Reise"], ["Ehrenamtlich", "Ehrenamtlich / Übung"]]) {
  test(`legacy pay filter ${filter} and stored writer value ${stored} select the same jobs`, () => {
    for (const locale of locales) for (const selection of [filter, stored]) {
      const browser = fixture("app/jobs/JobsContent.tsx", { serverJobs: jobs }, { locale, exportName: "JobsInner", view: { "jobs.activeType": "Kurzfilm", "jobs.payTypeFilter": selection } });
      const tree = browser.render();
      const expected = jobs.filter(job => jobMetadata.parseJobDescription(job.description).payType === stored).map(job => job.id);
      assert.deepEqual(links(tree, "/jobs/"), expected);
      assert.ok(selects(tree).some(select => select.props.value === filter));
      assert.equal(browser.fields.get("jobs.payTypeFilter"), selection, "Reading a legacy filter must not mutate saved state");
    }
  });
}

test("unknown formats, pay values and member prose are preserved exactly", () => {
  for (const locale of locales) for (const value of ["Member-defined format / 42", "constructor", "__proto__", "", "Kurzfilm by a member"]) {
    assert.equal(projectLabels.projectTypeLabel(value, translator(locale)), value);
    assert.equal(jobMetadata.jobPayLabel(value, translator(locale)), value);
    assert.equal(jobMetadata.canonicalJobPayType(value), value);
  }
  const prose = "Member's exact first paragraph\n\nSecond paragraph in another language\n\nFinal paragraph";
  const raw = `Rolle: Regisseur/in · Projekttyp: Kurzfilm · Vergütung: Bezahlt\n\n${prose}`;
  assert.equal(jobMetadata.parseJobDescription(raw).projectType, "Kurzfilm");
  assert.equal(jobMetadata.parseJobDescription(raw).description, prose);
  assert.equal(jobMetadata.parseJobDescription("One untouched paragraph").description, "One untouched paragraph");
});

test("all native project labels have stable values and locale-alphabetical filter ordering", () => {
  const values = ["Spielfilm", "Kurzfilm", "Serie", "Dokumentation", "Werbefilm", "Imagefilm", "Musikvideo", "Corporate", "Social Media", "Foto / Shooting", "Event", "Sonstiges", "TV / Serie", "Dokumentarfilm", "Instagram / Reels", "TikTok", "YouTube", "UGC Content", "Brand Content", "Fashion Shooting", "Produkt-Shooting", "Event-Fotografie", "Hochzeits-Fotografie", "Portrait-Shooting", "Werbe-Fotografie"];
  for (const locale of locales) {
    const options = projectLabels.projectTypeOptions(values, translator(locale), locale);
    assert.deepEqual(new Set(options.map(option => option.value)), new Set(values));
    assert.deepEqual(options.map(option => option.label), options.map(option => option.label).toSorted(new Intl.Collator(locale, { sensitivity: "base" }).compare));
    assert.equal(options.find(option => option.value === "Brand Content").label, messages[locale].ProjectTypeLabels.brandContent);
    assert.equal(options.find(option => option.value === "Hochzeits-Fotografie").label, messages[locale].ProjectTypeLabels.weddingPhotography);
  }
});

/** Server page adapters see synthetic rows only; a write or a real dependency fails immediately. */
function server(relative, locale, rows, extras = {}, env = {}) {
  const reads = [];
  const db = { from(table) {
    reads.push(table);
    const response = { data: rows[table] ?? [], error: null };
    const query = { select() { return query; }, eq() { return query; }, order() { return query; }, limit() { return Promise.resolve(response); }, range(from,to) { return Promise.resolve({...response,data:response.data.slice(from,to+1)}); }, maybeSingle() { return Promise.resolve({ ...response, data: response.data[0] ?? null }); }, then(resolve) { return Promise.resolve(response).then(resolve); } };
    return query;
  } };
  const exports = {}, imports = {
    "react/jsx-runtime": jsx,
    "next-intl/server": { getTranslations: async namespace => translator(locale, namespace), getLocale: async () => locale },
    "next/navigation": { notFound() { assert.fail("Unexpected notFound"); } },
    "next/link": { default: "test-link" },
    "lucide-react": new Proxy({}, { get: (_, name) => `test-icon-${String(name)}` }),
    "@clerk/nextjs/server": { auth() { assert.fail("Public metadata must not authenticate a real session"); } },
    "@/lib/db": { db },
    "@/lib/filmRoles": { FILM_DEPARTMENTS },
    "@/lib/job-desk-source": pure("lib/job-desk-source.ts"),
    "@/lib/external-job-feed": { externalFeed: async () => env.EXTERNAL_JOB_NOTICES_ENABLED === "1" ? rows.external_job_notices ?? [] : [] },
    "@/lib/projects-browse-server": { getBrowseProjects: async () => rows.projects ?? [] },
    "@/lib/project-browse-entry-server": { projectBrowseEntry: async () => ({ projects: rows.projects ?? [], paged: false }) },
    "@/components/ProjectBrowseEntry": { default: "test-project-browser" },
    "@/lib/project-category-filter": projectCategories,
    "@/app/projects/ProjectsContent": { default: "test-project-browser" },
    "@/lib/project-type-labels": projectLabels,
    "@/lib/job-metadata": jobMetadata,
    "@/lib/job-occupation": pure("lib/job-occupation.ts"),
    "@/lib/browse-geography": pure("lib/browse-geography.ts"),
    "@/lib/use-browse-geography": { useBrowseGeography: () => ({ preferred: null, key: "guest", setEnabled() {} }) },
    "@/lib/places/catalog": { placeReadFields: value => ({ city: value }) },
    "@/lib/places/public-map-point": { publicMapPoint: () => ({}) },
    "@/lib/project-media-rights": { publicProjectMedia: value => value },
    "@/lib/departments": { departments: [] },
    "@/lib/profile-privacy-server": { publicListingIds: async ids => new Set(ids.filter(id => (rows.listings ?? []).some(row => row.id === id))) },
    "@/lib/linked-profile-access": { visibleLinkedProfileIds: async () => new Set() },
    "@/lib/guards": { isAdminSession: async () => false },
    "@/lib/project-record": { toPublicProjectRecord: value => value },
    "@/lib/project-series-server": { getProjectSeries: async () => null },
    ...extras,
  };
  runInNewContext(code(relative), { exports, URL, Date, process: {env}, require(name) {
    if (Object.hasOwn(imports, name)) return imports[name];
    if (name.startsWith("@/components/") || name === "./JobsContent") return { default: "test-server-child" };
    assert.fail(`Unexpected server dependency ${name}`);
  } });
  return { ...exports, reads };
}

for (const locale of locales) test(`${locale}: server Jobs adapter and project/job public metadata use native display facts without changing canonical values`, async () => {
  const listing = { id: "synthetic-job", title: "Member's title", city: "Member city", description: jobs[0].description, price: 250, created_at: "2026-01-01T00:00:00Z" };
  const before = JSON.stringify(listing);
  const browse = server("app/jobs/page.tsx", locale, { privacy_visible_listings: [listing] });
  const page = await browse.default();
  const notices = node => elements(node, item => item.props?.href === "/jobs/external");
  assert.equal(notices(page).length, 0);
  const enabled = server("app/jobs/page.tsx", locale, { privacy_visible_listings: [listing] }, {}, { EXTERNAL_JOB_NOTICES_ENABLED: "1" });
  const enabledPage = await enabled.default();
  assert.equal(notices(enabledPage).length, 1);
  const directory = elements(enabledPage, element => Array.isArray(element.props?.serverJobs))[0];
  assert.equal(notices(directory).length, 1, "External jobs belong inside the directory below its fixed header");
  const browseJobs = elements(page, element => Array.isArray(element.props?.serverJobs))[0].props.serverJobs;
  assert.equal(jobMetadata.jobFacts(browseJobs[0]).projectType, "Kurzfilm");
  assert.equal(browseJobs[0].id, listing.id);
  const detail = server("app/jobs/[slug]/page.tsx", locale, { listings: [listing] });
  const metadata = await detail.generateMetadata({ params: Promise.resolve({ slug: listing.id }), searchParams: Promise.resolve({}) });
  assert.ok(metadata.description.includes(translator(locale)("Ui.text_75b346d26e4973")));
  const legacyDetail = server("app/jobs/[slug]/page.tsx", locale, { listings: [{ ...listing, description: "Untouched member prose without metadata" }] });
  const legacyTree = await legacyDetail.default({ params: Promise.resolve({ slug: listing.id }), searchParams: Promise.resolve({}) });
  const legacyJob = elements(legacyTree, element => element.props?.job)[0].props.job;
  assert.equal(jobMetadata.jobFacts(legacyJob).urgent, false);
  assert.equal(legacyJob.projectType, "");
  assert.equal(legacyJob.description, "Untouched member prose without metadata");
  const category = server("components/ProjectCategoryPage.tsx", locale, { projects });
  const categoryTree = await category.default({ config: { slug: "film", label: "Synthetic category", typeKeywords: ["Kurzfilm"], headline: "", highlight: "", description: "", badge: "", image: "/fixture.jpg" } });
  const categoryProps = elements(categoryTree, element => element.type === "test-project-browser")[0].props;
  assert.equal(categoryProps.category, "film");
  const categoryResults = fixture("app/projects/ProjectsContent.tsx", categoryProps, { locale }).render();
  assert.ok(text(categoryResults).includes(translator(locale)("Ui.text_75b346d26e4973")));
  assert.deepEqual(links(categoryResults, "/projects/").filter(id => projects.some(project => project.id === id)), ["short", "feature"]);
  const detailProject = { ...projects[0], description: null };
  const project = server("app/projects/[id]/page.tsx", locale, { project_credits: [], project_festivals: [] }, { "@/lib/project-records-server": { getProjectRecord: async () => ({ kind: "found", project: detailProject }) } });
  const projectMetadata = await project.generateMetadata({ params: Promise.resolve({ id: "short" }) });
  assert.ok(projectMetadata.description.includes(translator(locale)("Ui.text_75b346d26e4973")));
  detailProject.description = "Member's exact custom summary";
  assert.equal((await project.generateMetadata({ params: Promise.resolve({ id: "short" }) })).description, detailProject.description);
  assert.equal(JSON.stringify(listing), before);
});

test('progressive project cards still search project 107 and its series/year before slicing', () => {
 const catalogue=Array.from({length:107},(_,i)=>({id:`p${i}`,title:`Projekt ${String(i).padStart(3,'0')}`,year:2026,type:'Serie',director:'Regie',crew_count:0}));
 catalogue[106]={...catalogue[106],title:'Projekt 000',year:1990,director:'Letzte Regie',series_parent_id:'p0',episode_title:'Die letzte Zeugin'};
 const b=fixture('app/projects/ProjectsContent.tsx',{projects:catalogue},{extra:{'@/lib/use-native-app-appearance':{useNativeAppAppearance:()=>true},'./NativeProjectResults':{default:'test-ProjectBrowseResults'}}});
 // The expanded series also contains the link to its episode. Count series cards separately.
 const seriesLinks=tree=>links(tree,'/projects/').filter(id=>id!=='p106');
 let tree=b.render();assert.ok(links(tree,'/projects/').includes('p106'));assert.equal(seriesLinks(tree).length,24);assert.equal(controls(tree).resultCount,106);
 const more=elements(tree,e=>e.type==='button'&&text(e)==='Weitere anzeigen')[0];more.props.onClick();tree=b.render();assert.equal(seriesLinks(tree).length,48);
 controls(tree).onQueryChange('Die letzte Zeugin');tree=b.render();assert.deepEqual(seriesLinks(tree),['p0']);assert.equal(controls(tree).resultCount,1);
 controls(tree).onQueryChange('');tree=b.render();
 const year=selects(tree).find(s=>s.props.options.some(o=>o.value==='1990'));assert.ok(year);year.props.onChange('1990');tree=b.render();assert.deepEqual(seriesLinks(tree),['p0']);
 assert.match(text(tree),/1990/);assert.equal(catalogue.length,107);
});

test("external jobs share the search and count but never use the member detail or application routes",async()=>{
  const notice={id:"00000000-0000-4000-8000-000000000001",title:"Stage manager",employer:"Studio One",city:"Stockholm",country:"SE",pay:"paid",deadline:"2035-01-06",source_url:"https://source.example/ad",apply_url:"https://studio.example/apply"};
  for (const locale of locales) {
    const page=await server("app/jobs/page.tsx",locale,{external_job_notices:[notice]}, {}, {EXTERNAL_JOB_NOTICES_ENABLED:"1"}).default();
    const serverJobs=elements(page, el=>Array.isArray(el.props?.serverJobs))[0].props.serverJobs;
    assert.equal(serverJobs.length,1);
    const browser=fixture("app/jobs/JobsContent.tsx",{serverJobs:[...jobs,...serverJobs]},{locale,exportName:"JobsInner",view:{"jobs.query":"Studio One","jobs.payTypeFilter":"Paid"}});
    const tree=browser.render();
    assert.equal(controls(tree).resultCount,1);
    assert.equal(elements(tree,el=>el.props?.href==="/jobs/external?job="+notice.id).length,1);
    for (const url of [notice.source_url,notice.apply_url]) {
      const [link]=elements(tree,el=>el.props?.href===url);
      assert.equal(link.props.rel,"noopener noreferrer nofollow");
      assert.equal(link.props.target,"_blank");
    }
    assert.equal(elements(tree,el=>el.props?.href==="/jobs/external-"+notice.id).length,0);
  }
});

test('multiple departments in Jobs combine with role, pay and place, and each chip can be removed', () => {
  const urls=[];
  const rows=[
    job('camera','Kurzfilm','Paid',{category:'Kamera',location:'Berlin',description:'Rolle: Kamera-Operator · Vergütung: Paid\n\nMember description'}),
    job('light','Kurzfilm','Paid',{category:'Licht',location:'Berlin',description:'Rolle: Lichtpult Operator · Vergütung: Paid\n\nMember description'}),
    job('unpaid','Kurzfilm','Deferred Pay',{category:'Kamera',location:'Berlin'}),
    job('outside','Kurzfilm','Paid',{category:'Licht',location:'Oslo'}),
    job('other','Kurzfilm','Paid',{category:'Regie',location:'Berlin'}),
  ];
  const browser=fixture('app/jobs/JobsContent.tsx',{serverJobs:rows},{exportName:'JobsInner',extra:{
    'next/navigation':{useSearchParams:()=>new URLSearchParams('dept=kamera%2Clicht&pay=Paid&cityText=Berlin')},
    '@/lib/use-view-url':{useViewUrl:value=>urls.push(value)},
  }});
  let tree=browser.render();
  assert.deepEqual(links(tree,'/jobs/'),['camera','light']);
  assert.deepEqual(Array.from(controls(tree).categoryValues),['kamera','licht']);
  const role=selects(tree).find(s=>s.props.options.some(o=>o.value==='kamera-operator'));
  assert.ok(role.props.options.some(o=>o.value==='lichtpult-operator'));
  role.props.onChange('kamera-operator');tree=browser.render();
  assert.deepEqual(links(tree,'/jobs/'),['camera']);
  controls(tree).chips.find(c=>c.id==='department:kamera').onRemove();tree=browser.render();
  assert.deepEqual(links(tree,'/jobs/'),['light']);
  const params=()=>new URL(urls.at(-1),'https://fixture.invalid').searchParams;
  assert.equal(params().get('dept'),'licht');assert.equal(params().has('role'),false);
  controls(tree).onCategoryValuesChange(['licht','kamera']);tree=browser.render();
  assert.equal(params().get('dept'),'licht,kamera');assert.deepEqual(links(tree,'/jobs/'),['camera','light']);
  controls(tree).onReset();tree=browser.render();assert.equal(params().has('dept'),false);assert.equal(links(tree,'/jobs/').length,5);
});

test("only exact published editorial matches supply job departments for combined filters", async () => {
  const {rules}=pure("lib/job-desk-source.ts");
  const notices=rules.map(({title,employer,city},i)=>({
    title,employer,city,country:"SE",pay:"paid",id:String(i),deadline:"2030-01-01",
    source_url:"https://arbetsformedlingen.se/platsbanken/annonser/"+(10000000+i),
    apply_url:"https://employer.example/apply"
  }));
  const other=[{title:"Similar "+notices[0].title},{employer:"Other"},{city:"Elsewhere"},{country:"DE"},
    {source_url:"https://other.example/10000000"},{source_url:notices[0].source_url+"?other=1"}];
  const data=[...notices,...other.map((patch,i)=>({...notices[0],id:"unmatched-"+i,...patch}))];
  const page=await server("app/jobs/page.tsx","de",{external_job_notices:data},{},{EXTERNAL_JOB_NOTICES_ENABLED:"1"}).default();
  const serverJobs=elements(page,el=>Array.isArray(el.props?.serverJobs))[0].props.serverJobs;
  assert.deepEqual(Array.from(serverJobs.slice(0,notices.length),row=>row.category),
    Array.from(rules,rule=>FILM_DEPARTMENTS.find(d=>d.id===rule.trade).label));
  assert.ok(serverJobs.slice(notices.length).every(job=>job.category===undefined));
  const browser=fixture("app/jobs/JobsContent.tsx",{serverJobs},{locale:"de",exportName:"JobsInner"});
  const filters=controls(browser.render());
  assert.equal(filters.categories.length,new Set(rules.map(rule=>rule.trade)).size);
  filters.onCategoryValuesChange(["kostuem","veranstaltungstechnik"]);
  const tree=browser.render();
  assert.equal(controls(tree).resultCount,3);
  assert.equal(elements(tree,el=>el.props?.href?.startsWith("/jobs/external?job=")).length,3);
});

test("Jobs scopes every picker to the other filters before pagination and keeps active choices on zero results", () => {
  const camera = {
    category: "Kamera", location: "Berlin", place_country_code: "DE", title: "Berlin Studio", roleLabel: "Kamera-Operator",
    projectType: "Kurzfilm", payType: "Bezahlt", jobType: "freelance",
  };
  const serverJobs = [
    ...Array.from({length: 27}, (_, i) => ({...camera, id: "camera-" + i})),
    {...camera, id: "light", category: "Licht", roleLabel: "Lichtpult Operator", projectType: "Serie", payType: "Deferred Pay", jobType: "praktikum", urgent: true},
    {...camera, id: "camera-at", place_country_code: "AT", location: "Wien", title: "Wien Studio"},
    {...camera, id: "director-at", place_country_code: "AT", location: "Wien", title: "Wien Studio", category: "Regie", roleLabel: "Regisseur/in", projectType: "Spielfilm", payType: "Expenses Only", jobType: "festanstellung"},
  ];
  const browser = fixture("app/jobs/JobsContent.tsx", {serverJobs}, {exportName: "JobsInner", view: {"jobs.countryFilter": "DE"}});
  const options = tree => selects(tree).map(select => Array.from(select.props.options, o => o.value).sort());
  const depts = tree => Array.from(controls(tree).categories, o => o.value).sort();
  const places = tree => [...new Set(controls(tree).placeFilters.props.rows.map(row => row.place_country_code))].sort();
  const urgent = tree => elements(tree, el => el.type === "input" && el.props.type === "checkbox")[0];
  let tree = browser.render();
  assert.equal(controls(tree).resultCount, 28);
  assert.equal(links(tree, "/jobs/").length, 24);
  assert.deepEqual(depts(tree), ["kamera","licht"]);
  assert.deepEqual(options(tree), [["kamera-operator","lichtpult-operator"],["Kurzfilm","Serie"],["Deferred","Paid"],["freelance","praktikum"]]);
  assert.ok(urgent(tree));
  controls(tree).onCategoryValuesChange(["kamera"]);
  tree = browser.render();
  assert.deepEqual(depts(tree), ["kamera","licht"]);
  assert.deepEqual(options(tree), [["kamera-operator"],["Kurzfilm"],["Paid"],["freelance"]]);
  assert.deepEqual(places(tree), ["AT","DE"]);
  assert.equal(urgent(tree), undefined);
  controls(tree).onCategoryValuesChange(["kamera","licht"]);
  tree = browser.render();
  selects(tree)[2].props.onChange("Deferred");
  tree = browser.render();
  assert.equal(controls(tree).resultCount, 1);
  assert.deepEqual(options(tree), [["lichtpult-operator"],["Serie"],["Deferred","Paid"],["praktikum"]]);
  assert.deepEqual(places(tree), ["DE"]);
  urgent(tree).props.onChange({target: {checked: true}});
  tree = browser.render();
  assert.deepEqual(options(tree)[2], ["Deferred"]);
  controls(tree).onQueryChange("unavailable combination");
  tree = browser.render();
  assert.equal(controls(tree).resultCount, 0);
  assert.deepEqual(depts(tree), ["kamera","licht"]);
  assert.deepEqual(options(tree), [["Deferred"]]);
  assert.equal(urgent(tree).props.checked, true);
  assert.equal(controls(tree).placeFilters.props.value.country, "DE");
  controls(tree).chips.find(chip => chip.id === "department:kamera").onRemove();
  tree = browser.render();
  assert.deepEqual(depts(tree), ["licht"]);
  controls(tree).onReset();
  tree = browser.render();
  assert.deepEqual(depts(tree), ["kamera","licht","regie"]);
  controls(tree).onQueryChange("Wien Studio");
  tree = browser.render();
  assert.deepEqual(depts(tree), ["kamera","regie"]);
  assert.deepEqual(places(tree), ["AT"]);
});

test("Jobs omits empty detail fields for unclassified notices and can recover stale links", () => {
  const serverJobs = [{id: "public", title: "Prague studio", location: "Prag", place_country_code: "CZ"}];
  const browser = fixture("app/jobs/JobsContent.tsx", {serverJobs}, {exportName: "JobsInner", view: {
    "jobs.selectedDeptId": "kamera", "jobs.selectedRoleId": "kamera-operator",
    "jobs.activeType": "Documentary", "jobs.payTypeFilter": "Paid", "jobs.jobTypeFilter": "praktikum",
  }});
  let tree = browser.render();
  assert.equal(controls(tree).resultCount, 0);
  assert.deepEqual(Array.from(controls(tree).categories, o => o.value), ["kamera"]);
  assert.deepEqual(selects(tree).map(select => select.props.value), ["kamera-operator","Documentary","Paid","praktikum"]);
  for (const select of selects(tree)) assert.ok(select.props.options.some(option => option.value === select.props.value));
  controls(tree).onReset();
  tree = browser.render();
  assert.equal(controls(tree).resultCount, 1);
  assert.equal(controls(tree).categories.length, 0);
  assert.equal(selects(tree).length, 0);
});

test('project pickers share the live filter context and retain selected empty values in both complete and paged views', () => {
  const rows = [
    {...projects[0], place_country_code:'DE',phase:'dreh'},
    {...projects[1], place_country_code:'AT',phase:'entwicklung',type:'Werbefilm'},
  ];
  const browser = fixture('app/projects/ProjectsContent.tsx', {projects:rows}, {view:{'projects.country':'DE'}});
  let tree=browser.render();
  assert.deepEqual(Array.from(controls(tree).categories, o=>o.value),['film']);
  assert.ok(!text(tree).includes(translator('de')('ProjectPhase.planning')));
  controls(tree).onQueryChange('nothing matches this');
  tree=browser.render();
  assert.equal(selects(tree).length,0);
  assert.equal(controls(tree).categories.length,0);
  const remote=fixture('app/projects/ProjectsContent.tsx',{projects:[],paged:true,category:'film'},{
    view:{'projects.typeFilter':'Kurzfilm','projects.yearFilter':'1999'},
    extra:{'@/lib/use-project-pages':{useProjectPages:()=>({loading:false,checking:false,error:false,page:{
      query:{director:''},items:[],total:0,facets:{types:[],years:[],phases:[],directors:[],countries:[],categories:['werbung']},
    }})}},
  });
  tree=remote.render();
  assert.deepEqual(Array.from(controls(tree).categories, o=>o.value),['film','werbung']);
  assert.deepEqual(selects(tree).map(s=>s.props.value),['Kurzfilm','1999']);
  assert.ok(selects(tree).every(s=>s.props.options.some(o=>o.value===s.props.value)));
});
