import test from 'node:test';
import assert from 'node:assert/strict';
import { COMPANY_CATEGORIES } from './companyCategories.ts';
import { DEPARTMENTS } from './marketplaceCategories.ts';
import { occupationById, occupationCatalogue, occupationId, occupationReference } from './primary-occupation.ts';
import { createQuickStartIntentData, START_QUICK_START_DRAFT } from './quick-start-flow.ts';
import { companyRecommendations, setupRecommendations } from './setup-recommendations.ts';

function finished(intents, sections = {}, listings = {}) {
  return { ...START_QUICK_START_DRAFT, step: 'review', intents, sections, completed: {
    profile: intents.some(intent => !['company', 'search'].includes(intent)),
    company: intents.includes('company') ? 'saved-company' : undefined,
    listings,
  } };
}

function crew(...roles) {
  return finished(['crew'], { crew: { ...createQuickStartIntentData(),
    roles: roles.map(({ departmentId, label }) => ({ departmentId, role: label })) } });
}

function occupation(department, title) {
  const role = occupationById(occupationId(department, title));
  assert.ok(role, `Unknown occupation ${department} / ${title}`);
  return role;
}

const ids = plan => plan.map(item => item.id);
const camera = occupation('kamera', 'A-Kamera Operator');
const lighting = occupation('licht', 'Lichttechniker');
const author = occupation('drehbuch', 'Drehbuchautor*in');

for (const [department, title, ...expected] of [
  ['drehbuch', 'Drehbuchautor*in', 'spotlight', 'projects'],
  ['regie', 'Regisseur/in', 'spotlight', 'projects'],
  ['produktion', 'Produzent/in', 'projects', 'postJob'],
  ['produktion', 'Produktionsleiter (PL)', 'postJob', 'projects'],
  ['cast', 'Model', 'spotlight', 'jobs'],
  ['cast', 'Stunt Double', 'spotlight', 'marketplace'],
  ['kamera', 'A-Kamera Operator', 'marketplace', 'fundus'],
  ['licht', 'Lichttechniker', 'marketplace', 'fundus'],
  ['grip', 'Key Grip', 'marketplace', 'fundus'],
  ['ton', 'Tonmeister / Sound Mixer', 'marketplace', 'fundus'],
  ['foto', 'Fotograf/in', 'marketplace', 'spotlight'],
  ['kostuem', 'Costume Designer', 'fundus', 'marketplace'],
  ['art', 'Props Master (Chef-Requisiteur)', 'fundus', 'marketplace'],
  ['art', 'Production Designer', 'fundus', 'marketplace'],
  ['maske', 'Head of Make-up & Hair', 'fundus', 'spotlight'],
  ['post', 'Colorist', 'spotlight', 'jobs'],
  ['ki', 'KI-Animator/in', 'spotlight', 'projects'],
  ['musik', 'Komponist*in', 'spotlight', 'projects'],
  ['produktion', 'Location Scout', 'locations', 'projects'],
  ['set-logistik', 'Assistant Location Manager', 'locations', 'projects'],
  ['filmtiere-tiertraining', 'Filmtiertrainer/in', 'animals', 'spotlight'],
  ['sfx', 'Special Effects Supervisor', 'spotlight', 'marketplace'],
  ['catering-setverpflegung', 'Catering-Leitung', 'services'],
  ['set-logistik', 'Fahrer (PKW / LKW)', 'marketplace', 'services'],
  ['veranstaltungstechnik', 'Fachkraft für Veranstaltungstechnik', 'marketplace', 'fundus'],
  ['redaktion', 'Redakteur', 'spotlight', 'news'],
  ['public-relations', 'Marketing, PR', 'spotlight', 'news'],
  ['social', 'Content Creator', 'spotlight', 'news'],
  ['theater', 'Inspizient*in', 'spotlight', 'projects'],
]) {
  test(`personal completion — ${title}`, () => {
    assert.deepEqual(ids(setupRecommendations(crew(occupation(department, title)))), expected);
  });
}

for (const [category, ...expected] of [
  ['film-tv-studio', 'location', 'spotlight'],
  ['fotostudio', 'location', 'spotlight'],
  ['tonstudio', 'location', 'services'],
  ['synchronstudio', 'location', 'services'],
  ['virtual-production', 'location', 'services'],
  ['kameraverleih', 'marketplace', 'catalog'],
  ['lichtverleih', 'marketplace', 'catalog'],
  ['tonverleih', 'marketplace', 'catalog'],
  ['grip-verleih', 'marketplace', 'catalog'],
  ['equipment-hersteller', 'marketplace', 'spotlight'],
  ['kostumfundus', 'catalog', 'marketplace'],
  ['requisite', 'catalog', 'marketplace'],
  ['fahrzeugverleih', 'marketplace', 'catalog'],
  ['filmproduktion', 'projects', 'postJob'],
  ['animationsstudio', 'services', 'spotlight'],
  ['vfx-studio', 'services', 'spotlight'],
  ['postproduktion', 'services', 'spotlight'],
  ['casting-agentur', 'postJob', 'spotlight'],
  ['location-agentur', 'location', 'services'],
  ['catering-setverpflegung', 'services', 'catalog'],
  ['tiervermittlung', 'animals', 'services'],
  ['film-medienausbildung', 'schools', 'news'],
  ['filmverleih', 'spotlight', 'news'],
  ['filmvertrieb', 'spotlight', 'news'],
  ['filmversicherung', 'services', 'spotlight'],
  ['medienrecht', 'services', 'spotlight'],
]) {
  test(`company completion — ${category}`, () => {
    const draft = finished(['company'], { company: { ...createQuickStartIntentData(), categoryIds: [category] } });
    const plan = setupRecommendations(draft);
    assert.deepEqual(ids(plan), expected);
    assert.deepEqual(plan, companyRecommendations([category]));
  });
}

test('the selected main job wins over order, secondary occupation and inactive sections', () => {
  const draft = crew(camera, author);
  draft.sections.company = { ...createQuickStartIntentData(), categoryIds: ['fotostudio'] };
  draft.completed.company = 'inactive-company';
  draft.primaryOccupation = occupationReference(author);
  draft.additionalOccupation = occupationReference(camera);
  assert.deepEqual(setupRecommendations(draft), [{ id: 'spotlight', writer: true }, { id: 'projects' }]);
  draft.sections.crew.roles.reverse();
  draft.primaryOccupation = occupationReference(camera);
  draft.additionalOccupation = occupationReference(author);
  assert.deepEqual(setupRecommendations(draft), [{ id: 'marketplace', department: 'kamera' }, { id: 'fundus', area: 'equipment' }]);
});

test('old drafts never infer a main job or department from list position', () => {
  assert.deepEqual(setupRecommendations(crew(camera, author)), [{ id: 'spotlight' }]);
  assert.deepEqual(setupRecommendations(crew(author, camera)), [{ id: 'spotlight' }]);
  assert.deepEqual(setupRecommendations(crew(camera, lighting)), [{ id: 'marketplace' }, { id: 'fundus', area: 'equipment' }]);
  const costume = occupation('kostuem', 'Costume Designer');
  assert.deepEqual(setupRecommendations(crew(camera, costume)), setupRecommendations(crew(costume, camera)));
  assert.deepEqual(setupRecommendations({ ...crew(author), primaryOccupation: occupationReference(camera) }), [{ id: 'spotlight' }]);
  const talent = finished(['talent'], { talent: crew(occupation('cast', 'Model')).sections.crew });
  assert.deepEqual(ids(setupRecommendations(talent)), ['spotlight', 'jobs']);
});

test('only active completed paths count, saved offers keep their submission control instead of a duplicate creation link', () => {
  const location = finished(['location']);
  assert.deepEqual(setupRecommendations(location), [{ id: 'location' }]);
  assert.deepEqual(setupRecommendations(finished(['equipment'])), [{ id: 'marketplace' }]);
  assert.deepEqual(setupRecommendations(finished(['location'], {}, { location: 'already-created' })), []);
  assert.deepEqual(setupRecommendations(finished(['equipment'], {}, { equipment: 'already-created' })), []);
  assert.deepEqual(setupRecommendations({ ...location, completed: { profile: false, listings: {} } }), []);
  assert.deepEqual(setupRecommendations({ ...crew(camera), intents: ['search'] }), []);
  const sections = { company: { ...createQuickStartIntentData(), categoryIds: ['fotostudio'] } };
  assert.deepEqual(setupRecommendations(finished(['company', 'location'], sections, { location: 'draft' })), [{ id: 'spotlight' }]);
  assert.deepEqual(setupRecommendations(finished(['company'], sections, { location: 'inactive' }))[0], { id: 'location', studio: true });
});

test('two distinct company priorities beat secondary actions, duplicates and arbitrary department defaults', () => {
  assert.deepEqual(companyRecommendations(['fotostudio', 'fotostudio', 'lichtverleih']),
    [{ id: 'location', studio: true }, { id: 'marketplace', department: 'licht' }]);
  assert.deepEqual(companyRecommendations(['lichtverleih', 'kameraverleih']), [{ id: 'marketplace' }, { id: 'catalog' }]);
  assert.deepEqual(companyRecommendations(['lichtverleih']), [{ id: 'marketplace', department: 'licht' }, { id: 'catalog', department: 'licht' }]);
  assert.deepEqual(companyRecommendations(['kostumfundus'])[0], { id: 'catalog', area: 'costume', department: 'kostuem' });
  assert.deepEqual(companyRecommendations(['requisite'])[0], { id: 'catalog', area: 'props', department: 'requisiten' });
  assert.deepEqual(companyRecommendations(['location-agentur'])[0], { id: 'location' });
  assert.deepEqual(companyRecommendations(['No studio', 'constructor', '__proto__']), []);
});

test('each current occupation and company category yields up to two distinct actions in existing departments', () => {
  const validDepartments = new Set(DEPARTMENTS.map(row => row.id));
  function check(plan, key) {
    assert.ok(plan.length > 0 && plan.length <= 2, key);
    assert.equal(new Set(ids(plan)).size, plan.length, key);
    for (const item of plan) if (item.department) assert.ok(validDepartments.has(item.department), key);
  }
  for (const role of occupationCatalogue) check(setupRecommendations(crew(role)), role.roleId);
  for (const category of COMPANY_CATEGORIES) check(companyRecommendations([category.id]), category.id);
});
