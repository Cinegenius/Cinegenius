import { readFileSync } from 'node:fs';
import ts from 'typescript';
import { selectHomeCompanies } from './home-company-selection.ts';
import { collectFacetRows } from './browse-facets.ts';

export function homeCompaniesFixture(db) {
  const source = ts.transpileModule(readFileSync(new URL('./home-companies.ts', import.meta.url), 'utf8'), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
  }).outputText;
  const deps = { 'server-only': {}, '@/lib/db': { db }, '@/lib/browse-facets': { collectFacetRows }, '@/lib/home-company-selection': { selectHomeCompanies } };
  const mod = { exports: {} };
  new Function('require', 'module', 'exports', source)(name => {
    if (!(name in deps)) throw new Error(name);
    return deps[name];
  }, mod, mod.exports);
  return mod.exports;
}
