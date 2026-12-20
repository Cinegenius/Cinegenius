import {readFileSync} from 'node:fs';
import assert from 'node:assert/strict';
import ts from 'typescript';
import * as nativeSimple from './native-simple-app.ts';
import * as tasks from './auth-session-tasks.ts';

const compile = path => ts.transpileModule(readFileSync(new URL(path, import.meta.url), 'utf8'), {
  compilerOptions: {module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022},
}).outputText;
function load(code, dependencies) {
  const module = {exports: {}};
  new Function('require', 'module', 'exports', code)(name => {
    assert.ok(name in dependencies, name); return dependencies[name];
  }, module, module.exports);
  return module.exports;
}
const readiness = load(compile('./native-app-boot-readiness.ts'), {'./native-simple-app': nativeSimple, './auth-session-tasks': tasks});
const hookCode = compile('./use-filmjournal-account.ts');

/** Actual hook and classifier, with explicit synthetic Clerk snapshots. */
export function filmjournalAccountFixture(getAuth, getFilmjournal) {
  let override, loaded = true;
  const clerk = {
    useAuth: getAuth,
    useSession: () => {
      const auth = getAuth();
      return {isLoaded: loaded, session: override === undefined
        ? auth.userId ? {id: auth.sessionId, status: 'active', user: {id: auth.userId}, currentTask: null} : null
        : override};
    },
  };
  const exports = load(hookCode, {
    '@clerk/nextjs': clerk,
    './use-native-simple-app': {useNativeFilmjournal: getFilmjournal},
    './native-app-boot-readiness': readiness,
  });
  return {exports, session(value, isLoaded = true) {override = value; loaded = isLoaded;}};
}
