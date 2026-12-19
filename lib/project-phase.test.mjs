import test from 'node:test';
import assert from 'node:assert/strict';
import { PROJECT_PHASE_IDS, readProjectPhase, parseProjectPhaseFilter, matchesProjectPhase } from './project-phase.ts';

const phases = ['entwicklung', 'finanzierung', 'vorbereitung', 'dreh', 'postproduktion', 'fertiggestellt', 'veroeffentlicht'];
const malformed = [undefined, null, '', 'planung', 'Entwicklung', ' dreh', 'dreh ', 'completed', 'unknown', 'constructor', 'toString', '__proto__', 0, 2029, NaN, false, [], ['dreh'], {}, { status: 'dreh' }, Object.create({ status: 'dreh' }), new String('dreh')];
const invalidFilters = ['all', 'Alle', 'PLANUNG', 'planung ', ' dreh', 'unknown', 'constructor', 'toString', '__proto__', 0, 1, NaN, true, false, [], ['planung'], {}, { phase: 'dreh' }, Object.create({ phase: 'dreh' }), new String('dreh')];

test('the seven stable IDs are exact and runtime-readonly', () => {
  assert.deepEqual(PROJECT_PHASE_IDS, phases);
  assert.equal(Object.isFrozen(PROJECT_PHASE_IDS), true);
  assert.throws(() => PROJECT_PHASE_IDS.push('planung'), TypeError);
  assert.throws(() => { PROJECT_PHASE_IDS[0] = 'dreh'; }, TypeError);
});

test('legacy reader accepts each exact stable ID', () => {
  for (const phase of phases) assert.equal(readProjectPhase(phase), phase);
});

test('legacy reader retains malformed, inherited and future-year data as unknown', () => {
  for (const value of malformed) assert.equal(readProjectPhase(value), null);
  for (const year of [1990, 2029, 2099]) {
    assert.equal(readProjectPhase({ year }), null);
    assert.equal(readProjectPhase({ status: 'entwicklung', year }), null);
    assert.equal(matchesProjectPhase({ year }, 'planung'), false);
  }
});

test('query parser explicitly distinguishes unfiltered from each valid selection', () => {
  for (const value of [undefined, null, '']) assert.deepEqual(parseProjectPhaseFilter(value), { valid: true, value: null });
  for (const value of ['planung', ...phases]) assert.deepEqual(parseProjectPhaseFilter(value), { valid: true, value });
});

test('query parser rejects invalid values and inherited-key lookalikes', () => {
  for (const value of invalidFilters) assert.deepEqual(parseProjectPhaseFilter(value), { valid: false });
});

test('Planung matches exactly development and financing, never preparation', () => {
  for (const phase of phases) assert.equal(matchesProjectPhase(phase, 'planung'), ['entwicklung', 'finanzierung'].includes(phase));
  for (const value of malformed) assert.equal(matchesProjectPhase(value, 'planung'), false);
});

test('exact-phase filters match only their own canonical phase', () => {
  for (const filter of phases) {
    for (const phase of phases) assert.equal(matchesProjectPhase(phase, filter), phase === filter);
    for (const value of malformed) assert.equal(matchesProjectPhase(value, filter), false);
  }
});

test('only unfiltered catalogues include unknown old phases; untyped invalid filters fail closed', () => {
  for (const filter of [undefined, null, '']) {
    for (const phase of [...phases, ...malformed]) assert.equal(matchesProjectPhase(phase, filter), true);
  }
  for (const filter of invalidFilters) {
    for (const phase of [...phases, ...malformed]) assert.equal(matchesProjectPhase(phase, filter), false);
  }
});

test('reads, parsing and filtering do not mutate input or preserve mutable parser state', () => {
  const input = Object.freeze({ status: 'entwicklung', year: 2099 });
  const original = JSON.stringify(input);
  assert.equal(readProjectPhase(input), null);
  assert.deepEqual(parseProjectPhaseFilter(input), { valid: false });
  assert.equal(matchesProjectPhase(input, 'planung'), false);
  assert.equal(matchesProjectPhase(input, null), true);
  assert.equal(JSON.stringify(input), original);
  const prior = parseProjectPhaseFilter('dreh');
  prior.value = 'planung';
  assert.deepEqual(parseProjectPhaseFilter('dreh'), { valid: true, value: 'dreh' });
  assert.equal(matchesProjectPhase('dreh', 'dreh'), true);
  assert.deepEqual(PROJECT_PHASE_IDS, phases);
});
