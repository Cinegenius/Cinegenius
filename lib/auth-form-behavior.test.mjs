import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createRequire} from 'node:module';
import ts from 'typescript';
import {createTranslator} from 'next-intl';
import * as authOptions from './auth-options.ts';
import * as registrationTerms from './registration-terms.ts';
import * as errors from './auth-error-message.ts';
import * as signInFlow from './sign-in-flow.ts';
import * as passwordReset from './password-reset-flow.ts';
import * as authEmail from './auth-email.ts';

const require = createRequire(import.meta.url);
import {SUPPORTED_LOCALES as locales} from './i18n/locales.ts';
const source = readFileSync(new URL('../components/AuthForm.tsx', import.meta.url), 'utf8');
const compiled = ts.transpileModule(`${source}\nexport {SignInForm, SignUpForm};`, {
  compilerOptions: {target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.CommonJS, jsx: ts.JsxEmit.ReactJSX},
}).outputText;

const catalog = new Map();
function messagesFor(locale) {
  if (!catalog.has(locale)) catalog.set(locale, JSON.parse(readFileSync(new URL(`../messages/${locale}.json`, import.meta.url), 'utf8')));
  return catalog.get(locale);
}

function deferred() {
  let resolve;
  const promise = new Promise(done => { resolve = done; });
  return {promise, resolve};
}

/** Real JSX and event handlers; only hooks, navigation and Clerk I/O are controlled. */
function fixture({recovery = false, resumeChallenge = false, passkeySupported = () => true, mode = 'sign-up', locale = 'de', loaded = true, signedIn = false, initialStatus = 'missing_requirements', methods = {}, receiptResponse} = {}) {
  let cursor = 0;
  let tree;
  let currentLocale = locale;
  let isLoaded = loaded;
  let sdkLoaded = true;
  let currentSignedIn = signedIn;
  const timers = new Set();
  const hooks = [];
  const calls = [];
  const receiptRequests = [];
  const navigation = [];
  const observations = [];
  const daily = [];
  const analyticsContexts = [];
  const fields = Object.fromEntries(['firstName', 'lastName', 'emailAddress', 'phoneNumber', 'password', 'username', 'identifier', 'code', 'captcha', 'legalAccepted'].map(key => [key, null]));
  const call = async (name, params) => {
    calls.push({name, params});
    return methods[name] ? methods[name](params, resource) : {error: null};
  };
  const resource = {
    status: initialStatus,
    passkey: params => call('passkey', params),
    sso: params => call('sso', params),
    requiredFields: ['email_address', 'password'],
    missingFields: [],
    supportedSecondFactors: [],
    password: params => call('password', params),
    reset: () => call('reset'),
    create: params => call('create', params),
    finalize: async params => {
      calls.push({name: 'finalize'});
      if (methods.finalize) return methods.finalize(params, resource);
      await params.navigate({session: {currentTask: null}, decorateUrl: url => url});
      return {error: null};
    },
    verifications: {
      sendEmailCode: () => call('signup.sendEmailCode'),
      verifyEmailCode: params => call('signup.verifyEmailCode', params),
    },
    emailCode: {
      sendCode: params => call('signin.sendEmailCode', params),
      verifyCode: params => call('signin.verifyEmailCode', params),
    },
    resetPasswordEmailCode: {
      sendCode: () => call('reset.sendCode'),
      verifyCode: params => call('reset.verifyCode', params),
      submitPassword: params => call('reset.submitPassword', params),
    },
    mfa: Object.fromEntries(['passkey', 'sendEmailCode', 'sendPhoneCode', 'verifyEmailCode', 'verifyPhoneCode', 'verifyTOTP', 'verifyBackupCode'].map(name => [name, params => call(`mfa.${name}`, params)])),
  };
  const translator = namespace => createTranslator({locale: currentLocale, messages: messagesFor(currentLocale), namespace, onError(error) { throw error; }});
  const dependencies = {
    react: {
      useSyncExternalStore: (_,read) => read(),
      useState(initial) {
        const index = cursor++;
        if (!(index in hooks)) hooks[index] = typeof initial === 'function' ? initial() : initial;
        return [hooks[index], value => { hooks[index] = typeof value === 'function' ? value(hooks[index]) : value; }];
      },
      useRef(initial) {
        const index = cursor++;
        if (!(index in hooks)) hooks[index] = {current: initial};
        return hooks[index];
      },
      useMemo: compute => compute(),
      useCallback: callback => callback,
      useEffect(effect, deps) {
        if (deps?.length === 0) effect();
        if (deps?.length === 1 && typeof deps[0] === 'number') {
          const index = cursor++;
          if (hooks[index]?.seconds !== deps[0]) {
            hooks[index]?.cleanup?.();
            hooks[index] = {seconds: deps[0], cleanup: effect()};
          }
        }
      },
    },
    'next-intl': {useTranslations: translator, useLocale: () => currentLocale},
    '@clerk/nextjs': {
      useSignUp: () => ({signUp: resource, errors: {fields, global: null, raw: null}, fetchStatus: 'idle'}),
      useSignIn: () => ({signIn: resource, errors: {fields, global: null, raw: null}, fetchStatus: 'idle'}),
      useAuth: () => ({isLoaded, isSignedIn: currentSignedIn}),
      useClerk: () => ({loaded: sdkLoaded, navigate: async target => { navigation.push(target); }}),
    },
    'next/link': {__esModule: true, default: 'a'},
    'next/navigation': {useRouter: () => ({replace: target => navigation.push(target)})},
    'lucide-react': {Eye: 'i', EyeOff: 'i'},
    '@/components/AuthOptions': {AuthOptions: 'auth-options'},
    '@/lib/auth-options': {...authOptions, browserAuthCapabilities: () => ({passkey: passkeySupported()})},
    '@/lib/registration-terms': registrationTerms,
    '@/lib/auth-error-message': errors,
    '@/lib/auth-email': authEmail,
    '@/components/AuthServiceNotice': {AuthServiceNotice: 'auth-service-notice'},
    '@/lib/sign-in-flow': signInFlow,
    '@/lib/password-reset-flow': passwordReset,
    '@/lib/use-registration-daily': { useRegistrationDaily: hasInputIssue => {
      if (hasInputIssue && !daily.includes('input')) daily.push('input');
      return step => daily.push(step);
    }},
    '@/lib/use-setup-analytics': {useSetupAnalytics: context => {
      analyticsContexts.push(context);
      return event => observations.push({event, ...context});
    }},
    'react/jsx-runtime': require('react/jsx-runtime'),
  };
  const loadedModule = {exports: {}};
  new Function('require', 'module', 'exports', 'window', 'fetch', compiled)(name => {
    assert.ok(Object.hasOwn(dependencies, name), `Uncontrolled dependency: ${name}`);
    return dependencies[name];
  }, loadedModule, loadedModule.exports, {
    location: {origin: 'https://www.cinegenius.co'},
    setTimeout(fn) { timers.add(fn); return fn; },
    clearTimeout(fn) { timers.delete(fn); },
  }, async (url, options) => {
    assert.equal(url, '/api/registration/terms');
    receiptRequests.push(JSON.parse(options.body));
    return receiptResponse ? receiptResponse() : Response.json({receipt: 'synthetic-signed-receipt'});
  });
  const walk = node => node == null || typeof node !== 'object' ? [] : Array.isArray(node) ? node.flatMap(walk) : [node, ...walk(node.props?.children)];
  const text = node => node == null || typeof node === 'boolean' ? '' : typeof node === 'string' || typeof node === 'number' ? String(node) : Array.isArray(node) ? node.map(text).join(' ') : text(node.props?.children);
  const render = (providerDestination = '/profile-setup?welcome=1') => {
    cursor = 0;
    tree = loadedModule.exports[mode === 'sign-up' ? 'SignUpForm' : 'SignInForm']({recovery, resumeChallenge, providerDestination, destination: '/profile-setup?welcome=1', signInDestination: '/sign-in', signUpDestination: '/sign-up'});
  };
  const nodes = () => walk(tree);
  render();
  return {
    resource, calls, receiptRequests, fields, navigation, observations, daily, analyticsContexts, render, nodes,
    t: (key, params) => translator()(key, params),
    text: () => text(tree),
    alerts: () => nodes().filter(node => node.props?.role === 'alert').map(text),
    submit: () => nodes().find(node => node.type === 'form').props.onSubmit({preventDefault() {}}),
    button: key => nodes().find(node => node.type === 'button' && text(node) === translator('auth')(key)),
    link: key => nodes().find(node => node.type === 'a' && text(node) === translator('auth')(key)),
    openRegistration(destination) { mode = 'sign-up'; hooks.length = 0; render(destination); },
    expireTimers() { for (const fn of [...timers]) { timers.delete(fn); fn(); } },
    advanceSeconds(seconds) { for (let i = 0; i < seconds; i++) { this.expireTimers(); render(); } },
    fill(typeOrId, value) {
      const input = nodes().find(node => node.type === 'input' && (node.props.id === typeOrId || (node.props.type ?? "text") === typeOrId));
      assert.ok(input, `Missing input ${typeOrId}`);
      input.props.onChange({target: {value}});
      render();
    },
    checkTerms(checked = true) { nodes().find(n => n.props?.id === 'registration-terms').props.onChange({target: {checked}}); render(); },
    credentials({acceptTerms = true} = {}) { this.fill('email', 'member@example.invalid'); this.fill('password', 'fixture-passphrase'); if(mode === 'sign-up' && acceptTerms) this.checkTerms(); },
    setLoaded(value) { isLoaded = value; render(); },
    setServiceLoaded(value) { sdkLoaded = value; render(); },
    setSignedIn(value) { currentSignedIn = value; render(); },
    setLocale(value) { currentLocale = value; render(); },
  };
}

for (const mode of ['sign-in', 'sign-up']) {
  test(`${mode} keeps the password private until requested and preserves the value across toggles`, async () => {
    for (const locale of locales) {
      const f = fixture({mode, locale});
      const id = mode + '-password';
      const input = () => f.nodes().find(n => n.type === 'input' && n.props.id === id).props;
      const toggle = () => f.nodes().find(n => n.type === 'button' && n.props['aria-controls'] === id).props;
      assert.ok(f.nodes().some(n => n.type === 'label' && n.props.htmlFor === id));
      f.fill(id, 'fixture-passphrase');
      for (const visible of [false, true, false]) {
        assert.equal(input().value, 'fixture-passphrase');
        assert.equal(input().type, visible ? 'text' : 'password');
        assert.equal(input().autoComplete, mode === 'sign-up' ? 'new-password' : 'current-password');
        assert.equal(input().spellCheck, false);
        assert.equal(toggle().type, 'button');
        assert.equal(toggle()['aria-pressed'], visible);
        assert.equal(toggle()['aria-label'], f.t(visible ? 'auth.hidePassword' : 'auth.showPassword'));
        toggle().onClick(); f.render();
      }
      assert.deepEqual(f.observations, []);
      assert.deepEqual(f.calls, []);
      assert.deepEqual(f.receiptRequests, []);
      await f.submit(); f.render();
      assert.equal(input().type, 'password');
      assert.equal(input().value, 'fixture-passphrase');
      assert.doesNotMatch(JSON.stringify(f.observations), /fixture-passphrase/);
    }
  });
}

test('password recovery does not retain an earlier reveal when returning to sign-in', () => {
  const f = fixture({mode:'sign-in'});
  f.fill('password', 'fixture-passphrase');
  f.nodes().find(n => n.props?.['aria-controls'] === 'sign-in-password').props.onClick(); f.render();
  f.button('forgotPassword').props.onClick(); f.render();
  assert.ok(!f.nodes().some(n => n.props?.['aria-controls'] === 'sign-in-password'));
  f.button('backSignIn').props.onClick(); f.render();
  assert.equal(f.nodes().find(n => n.props?.id === 'sign-in-password').props.type, 'password');
  assert.deepEqual(f.calls, []);
});

function checkRegistrationError(f, step, field) {
  const context = f.analyticsContexts.at(-1);
  assert.equal(context.step, step);
  assert.equal(context.errorField, field);
  assert.equal(context.errorCode, field ? 'invalid_field' : 'validation_or_request');
  assert.doesNotMatch(JSON.stringify(f.analyticsContexts), /member@|PRIVATE|123456|fixture-passphrase/);
  assert.equal(f.alerts().length, 1);
  const invalid = f.nodes().filter(n => n.type === 'input' && n.props['aria-invalid']);
  assert.equal(invalid.length, field ? 1 : 0);
  if (field) {
    const autocomplete = {email: 'email', password: 'new-password', firstName: 'given-name', lastName: 'family-name', verification_code: 'one-time-code'};
    if (field === 'terms') assert.equal(invalid[0].props.id, 'registration-terms');
    else assert.equal(invalid[0].props.autoComplete, autocomplete[field]);
    const alert = f.nodes().find(n => n.props?.role === 'alert');
    assert.ok(alert.props.id);
    assert.equal(invalid[0].props['aria-describedby'], alert.props.id);
  }
}

test('registration reports only the visible invalid field and clears the hint when edited', async () => {
  for (const field of ['email', 'password', 'terms', 'firstName', 'lastName']) {
    const f = fixture();
    if (field === 'firstName' || field === 'lastName') f.resource.requiredFields.push(field === 'firstName' ? 'first_name' : 'last_name');
    f.credentials({acceptTerms: field !== 'terms'});
    if (field === 'email' || field === 'password') f.fill(field, 'x');
    await f.submit(); f.render();
    checkRegistrationError(f, 'credentials', field);
    assert.deepEqual(f.receiptRequests, []);
    assert.deepEqual(f.calls, []);
    if (field === 'terms') f.checkTerms();
    else f.fill(field === 'firstName' || field === 'lastName' ? 'text' : field, 'corrected');
    assert.equal(f.alerts().length, 0);
    assert.equal(f.analyticsContexts.at(-1).errorCode, null);
  }
});

test('only explicit Clerk validation failures identify an input, including field-only errors', async () => {
  const f = fixture({methods: {password: () => { throw {code: 'form_identifier_exists', message: 'PRIVATE'}; }}});
  f.credentials(); await f.submit(); f.render();
  checkRegistrationError(f, 'credentials', 'email');
  const direct = fixture();
  direct.fields.firstName = {code: 'form_param_nil'};
  direct.fields.code = {code: 'form_code_incorrect'};
  direct.render();
  assert.deepEqual(direct.alerts(), [], 'Hidden fields from another step are ignored');
  direct.fields.emailAddress = {code: 'form_param_format_invalid', message: 'PRIVATE'};
  direct.render();
  checkRegistrationError(direct, 'credentials', 'email');
  direct.fill('email', 'member@example.invalid');
  assert.deepEqual(direct.alerts(), []);
});

test('receipt, send and verification service failures never mark credentials or codes as invalid', async () => {
  const receipt = fixture({receiptResponse: () => { throw new Error('PRIVATE'); }});
  receipt.credentials(); await receipt.submit(); receipt.render();
  checkRegistrationError(receipt, 'credentials');
  const send = fixture({methods: {'signup.sendEmailCode': () => ({error: {code: 'network_timeout'}})}});
  send.credentials(); await send.submit(); send.render();
  checkRegistrationError(send, 'verify');
  for (const code of ['network_error', 'too_many_verification_attempts', 'unknown_failure']) {
    const f = fixture({methods: {'signup.verifyEmailCode': () => {
      const error = {code, longMessage: 'PRIVATE 123456'};
      if (code === 'network_error') throw error;
      return {error};
    }}});
    f.credentials(); await f.submit(); f.render();
    f.fill('text', ' '); await f.submit(); f.render();
    checkRegistrationError(f, 'verify', 'verification_code');
    assert.equal(f.calls.filter(item => item.name === 'signup.verifyEmailCode').length, 0);
    f.fill('text', '123456'); await f.submit(); f.render();
    checkRegistrationError(f, 'verify');
    assert.doesNotMatch(f.text(), /PRIVATE/);
  }
});

test('native auth readiness reflects the loaded usable guest form and excludes a signed-in pending redirect', () => {
  for (const mode of ['sign-in', 'sign-up']) {
    const f = fixture({ mode, loaded: false });
    const marker = () => f.nodes().find(node => node.props && Object.hasOwn(node.props, 'data-native-auth-ready')).props['data-native-auth-ready'];
    assert.equal(marker(), undefined); f.setLoaded(true); assert.equal(marker(), 'v1');
    if (mode === 'sign-up') {
      f.resource.requiredFields.push('legal_accepted'); f.render();
      assert.equal(f.button('createAccount').props.disabled, true); assert.equal(marker(), 'v1', 'Unchecked required consent does not hide an otherwise usable form');
    }
    f.setSignedIn(true); assert.equal(marker(), undefined, 'A form awaiting the active-session redirect must not release native startup');
    assert.equal(f.calls.length, 0, 'The readiness marker itself never submits authentication');
  }
});

for (const locale of locales) {
  test(`${locale}: a rejected registration password explains the breach without exposing provider copy`, async () => {
    const f = fixture({locale, methods: {password: () => ({error: {errors: [{code: 'form_password_pwned', longMessage: 'PRIVATE member@example.invalid password=secret'}]}})}});
    f.credentials();
    await f.submit(); f.render();
    assert.deepEqual(f.alerts(), [f.t('auth.passwordCompromisedSignup')]);
    checkRegistrationError(f, 'credentials', 'password');
    assert.doesNotMatch(f.text(), /PRIVATE|password=secret/);
    assert.deepEqual(f.calls.map(call => call.name), ['password']);
    assert.equal(f.nodes().find(node => node.type === 'input' && node.props.type === 'email').props.value, 'member@example.invalid');
  });

  for (const [code, key] of [['form_password_pwned', 'passwordPwnedSignIn'], ['form_password_compromised', 'passwordCompromisedSignIn'], ['form_password_not_set', 'passwordUnavailable']]) {
    test(`${locale}: sign-in provides the intended recovery for ${code}`, async () => {
      const f = fixture({mode: 'sign-in', locale, methods: {password: () => ({error: {code, message: 'PRIVATE provider details'}})}});
      f.credentials(); await f.submit(); f.render();
      assert.deepEqual(f.alerts(), [f.t(`auth.${key}`)]);
      assert.ok(f.button('forgotPassword'));
      assert.ok(f.button('emailSignIn'));
      assert.deepEqual(f.calls.map(call => call.name), ['password'], 'no automatic email or recovery request');
      assert.doesNotMatch(f.text(), /PRIVATE provider/);
    });
  }

  for (const [code, key] of [['verification_expired', 'codeExpired'], ['form_code_incorrect', 'codeIncorrect']]) {
    test(`${locale}: registration keeps verification required after ${code}`, async () => {
      const f = fixture({locale, methods: {'signup.verifyEmailCode': () => ({error: {errors: [{code}]}})}});
      f.credentials(); await f.submit(); f.render();
      assert.ok(f.button('verifyEmail'));
      f.fill('text', '123456'); await f.submit(); f.render();
      assert.deepEqual(f.alerts(), [f.t(`auth.${key}`)]);
      checkRegistrationError(f, 'verify', 'verification_code');
      assert.ok(f.nodes().some(n => n.type === 'button' && n.props.disabled && n.props.children === f.t('auth.retrySeconds', {seconds: 30})));
      assert.equal(f.navigation.length, 0);
      assert.equal(f.calls.filter(call => call.name === 'finalize').length, 0);
    });
  }
}

test('thrown and returned errors use safe code mappings; unknown provider text never becomes UI', async () => {
  for (const [failure, key] of [[{code: 'too_many_requests'}, 'tooManyAttempts'], [new TypeError('Failed to fetch'), 'connectionError'], [{code: 'unrecognized_code', longMessage: 'PRIVATE email@example.invalid'}, 'registrationError']]) {
    for (const thrown of [false, true]) {
      const f = fixture({methods: {password: () => { if (thrown) throw failure; return {error: failure}; }}});
      f.credentials(); await f.submit(); f.render();
      assert.deepEqual(f.alerts(), [f.t(`auth.${key}`)]);
      assert.doesNotMatch(f.text(), /PRIVATE|email@example.invalid/);
    }
  }
  assert.equal(errors.authErrorMessageKey(Object.defineProperty({}, 'code', {get() { throw new Error('PRIVATE'); }})), null);
});

for (const mode of ['sign-up', 'sign-in']) {
  test(`${mode}: a truthy SDK proxy cannot submit until Clerk has loaded`, async () => {
    const f = fixture({mode, loaded: false});
    f.credentials();
    assert.equal(f.nodes().find(node => node.type === 'button' && node.props.type === 'submit').props.disabled, true);
    assert.ok(f.text().includes(f.t('auth.loadingService')));
    await f.submit();
    assert.equal(f.calls.length, 0);
    f.setLoaded(true);
    assert.equal(f.nodes().find(node => node.type === 'input' && node.props.type === 'email').props.value, 'member@example.invalid');
    await f.submit(); f.render();
    assert.equal(f.calls.filter(call => call.name === 'password').length, 1);
  });

  test(`${mode}: repeated events and rerenders cannot duplicate an in-flight password request`, async () => {
    const pending = deferred();
    const f = fixture({mode, methods: {password: () => pending.promise}});
    f.credentials();
    const first = f.submit();
    const repeatedBeforeRender = f.submit();
    f.render();
    assert.equal(f.nodes().find(node => node.type === 'button' && node.props.type === 'submit').props.disabled, true);
    await f.submit();
    await new Promise(resolve => setImmediate(resolve));
    assert.equal(f.calls.length, 1);
    pending.resolve({error: {code: 'too_many_requests'}});
    await Promise.all([first, repeatedBeforeRender]); f.render();
    assert.equal(f.nodes().find(node => node.type === 'button' && node.props.type === 'submit').props.disabled, false);
    assert.deepEqual(f.alerts(), [f.t('auth.tooManyAttempts')]);
  });
}

test('email-only registration gives the local password requirement without creating an account', async () => {
  const f = fixture(); f.fill('email', 'member@example.invalid'); f.checkTerms();
  await f.submit(); f.render();
  assert.deepEqual(f.alerts(), [f.t('auth.passwordLength')]);
  assert.equal(f.calls.length, 0);
  assert.equal(f.nodes().find(node => node.type === 'button' && node.props.type === 'submit').props.disabled, false);
});

for (const locale of locales) {
  test(`${locale}: password sign-in continues an explicit needs_new_password status`, async () => {
    const f = fixture({mode: 'sign-in', locale, methods: {password: (_params, resource) => { resource.status = 'needs_new_password'; return {error: null}; }, 'reset.submitPassword': (_params, resource) => { resource.status = 'complete'; return {error: null}; }}});
    f.credentials(); await f.submit(); f.render();
    assert.ok(f.button('savePassword'));
    assert.ok(f.text().includes(f.t('auth.passwordChangeRequired')));
    assert.equal(f.calls.filter(call => call.name.includes('sendCode') || call.name.includes('sendEmailCode')).length, 0);
    f.fill('reset-new-password', 'new-fixture-passphrase');
    f.fill('reset-confirm-password', 'new-fixture-passphrase');
    await f.submit(); f.render();
    assert.equal(f.calls.filter(call => call.name === 'reset.submitPassword').length, 1);
    assert.equal(f.calls.filter(call => call.name === 'finalize').length, 1);
    assert.deepEqual(f.navigation, ['/profile-setup?welcome=1']);
  });
}

test('a resumed password-change attempt survives loading and all supported locale changes without resetting entered passwords', () => {
  const f = fixture({mode: 'sign-in', loaded: false, initialStatus: 'needs_new_password'});
  assert.equal(f.button('savePassword'), undefined);
  f.setLoaded(true);
  f.fill('reset-new-password', 'new-fixture-passphrase');
  f.fill('reset-confirm-password', 'new-fixture-passphrase');
  for (const locale of locales) {
    f.setLocale(locale);
    assert.ok(f.button('savePassword'));
    assert.equal(f.nodes().find(node => node.props?.id === 'reset-new-password').props.value, 'new-fixture-passphrase');
    assert.equal(f.nodes().find(node => node.props?.id === 'reset-confirm-password').props.value, 'new-fixture-passphrase');
  }
  assert.equal(f.calls.length, 0);
});

test('an explicitly requested email-code sign-in can continue to a mandatory password change', async () => {
  const f = fixture({mode: 'sign-in', methods: {'signin.verifyEmailCode': (_params, resource) => { resource.status = 'needs_new_password'; return {error: null}; }}});
  f.fill('email', 'member@example.invalid');
  f.button('emailSignIn').props.onClick(); await new Promise(resolve => setImmediate(resolve)); f.render();
  f.fill('text', '123456'); await f.submit(); f.render();
  assert.ok(f.button('savePassword'));
  assert.deepEqual(f.calls.map(call => call.name), ['signin.sendEmailCode', 'signin.verifyEmailCode']);
  assert.equal(f.navigation.length, 0);
});

test('registration activates the session only after successful email verification', async () => {
  const f = fixture({methods: {'signup.verifyEmailCode': (_params, resource) => { resource.status = 'complete'; return {error: null}; }}});
  f.credentials(); await f.submit(); f.render();
  assert.equal(f.navigation.length, 0);
  f.fill('text', '123456'); await f.submit(); f.render();
  assert.deepEqual(f.calls.map(call => call.name), ['password', 'signup.sendEmailCode', 'signup.verifyEmailCode', 'finalize']);
  assert.deepEqual(f.daily, ['started', 'requested', 'verified', 'completed']);
  assert.deepEqual(f.navigation, ['/profile-setup?welcome=1']);
});

test('registration distinguishes invalid input, service failure, failed verification and failed finalization', async () => {
  const invalid = fixture();
  invalid.credentials(); invalid.fill('email', 'incomplete');
  await invalid.submit(); invalid.render();
  assert.deepEqual(invalid.daily, ['started', 'input']);
  assert.deepEqual(invalid.receiptRequests, []);

  const failed = fixture({methods: {password: () => ({error: {code: 'network_error'}})}});
  failed.credentials(); await failed.submit(); failed.render();
  assert.deepEqual(failed.daily, ['started']);

  const unverified = fixture({methods: {'signup.verifyEmailCode': () => ({error: {code: 'form_code_incorrect'}})}});
  unverified.credentials(); await unverified.submit(); unverified.render();
  unverified.fill('text', '123456'); await unverified.submit(); unverified.render();
  assert.deepEqual(unverified.daily, ['started', 'requested']);

  const uncommitted = fixture({methods: {
    'signup.verifyEmailCode': (_, resource) => { resource.status = 'complete'; return {error: null}; },
    finalize: () => ({error: {code: 'network_error'}}),
  }});
  uncommitted.credentials(); await uncommitted.submit(); uncommitted.render();
  uncommitted.fill('text', '123456'); await uncommitted.submit(); uncommitted.render();
  assert.deepEqual(uncommitted.daily, ['started', 'requested', 'verified']);
  assert.deepEqual(uncommitted.navigation, []);
});

test('real second-factor requirements stay mandatory after password sign-in', async () => {
  const f = fixture({mode: 'sign-in', methods: {password: (_params, resource) => { resource.status = 'needs_second_factor'; resource.supportedSecondFactors = [{strategy: 'email_code'}]; return {error: null}; }}});
  f.credentials(); await f.submit(); f.render();
  assert.ok(f.button('verifyCode'));
  assert.ok(f.button('sendNewCode'));
  assert.deepEqual(f.calls.map(call => call.name), ['password', 'mfa.sendEmailCode']);
  assert.equal(f.navigation.length, 0);
});

const mfaCodeChannels = [
  ['email_code', 'mfa.sendEmailCode', 'Ui.text_a61a03e5cd6b6a'],
  ['phone_code', 'mfa.sendPhoneCode', 'Ui.text_463bc84306a541'],
];
const settleActions = () => new Promise(resolve => setImmediate(resolve));
const verificationInput = f => f.nodes().find(node => node.type === 'input' && node.props.autoComplete === 'one-time-code');

for (const locale of locales) {
  test(`${locale}: wrong password and unknown email show the same single alert and explicit ways forward`, async () => {
    let expected;
    for (const [field, code] of [['identifier', 'form_identifier_not_found'], ['password', 'form_password_incorrect']]) {
      const failure = {code, message: 'PRIVATE provider response'};
      const f = fixture({mode: 'sign-in', locale, methods: {password: () => {
        if (field === 'identifier') throw {errors: [failure]};
        return {error: failure};
      }}});
      f.credentials();
      assert.equal(f.link('createAccount'), undefined);
      assert.equal(f.button('resetPassword'), undefined);
      f.fields[field] = failure;
      await f.submit(); f.render();
      assert.deepEqual(f.alerts(), [f.t('auth.credentialsError')]);
      assert.equal(f.text().split(f.t('auth.credentialsError')).length, 2);
      assert.doesNotMatch(f.text(), /PRIVATE|member@|fixture-passphrase/);
      expected ??= f.text();
      assert.equal(f.text(), expected);
      const alertId = f.nodes().find(n => n.props?.role === 'alert').props.id;
      assert.ok(alertId);
      assert.equal(f.nodes().filter(n => n.type === 'input' && n.props['aria-invalid'] && n.props['aria-describedby'] === alertId).length, 2);
      assert.equal(f.link('createAccount').props.href, '/sign-up');
      assert.equal(f.link('resume').props.href, '/sign-up');
      assert.equal(f.button('resetPassword').props.type, 'button');
      assert.equal(f.button('resetPassword').props.disabled, false);
      assert.ok(f.button('emailSignIn'));
      assert.deepEqual(f.calls.map(c => c.name), ['password']);
      assert.deepEqual(f.receiptRequests, []);
      f.fill(field === 'identifier' ? 'email' : 'password', 'corrected');
      assert.deepEqual(f.alerts(), []);
      assert.ok(!f.text().includes(f.t('auth.credentialsError')));
      assert.equal(f.button('resetPassword'), undefined);
    }
  });
}

test('only a matching same-tab registration switch can prefill the email, once, without password or consent', async () => {
  for (const path of ['matching', 'unrelated', 'expired', 'no navigation', 'resume']) {
    const f = fixture({mode: 'sign-in', methods: {password: () => ({error: {code: 'form_password_or_identifier_incorrect'}})}});
    f.credentials(); await f.submit(); f.render();
    const link = f.link('createAccount');
    assert.equal(link.props.href, '/sign-up');
    assert.equal(link.props.onClick, undefined, 'opening a new tab must not prime a later same-tab visit');
    if (path !== 'no navigation') link.props.onNavigate();
    if (path === 'expired') f.expireTimers();
    if (path === 'resume') Object.assign(f.resource, {id: 'attempt', emailAddress: 'pending@example.invalid', hasPassword: true, unverifiedFields: ['email_address']});
    f.openRegistration(path === 'unrelated' ? '/another-page' : undefined);
    const value = type => f.nodes().find(n => n.props?.type === type).props.value;
    if (path === 'resume') {
      assert.ok(verificationInput(f));
      assert.match(f.text(), /pending@example.invalid/);
      assert.doesNotMatch(f.text(), /member@example.invalid/);
    } else {
      assert.equal(value('email'), path === 'matching' ? 'member@example.invalid' : '');
      assert.equal(value('password'), '');
      assert.equal(f.nodes().find(n => n.props?.type === 'checkbox').props.checked, false);
      f.openRegistration();
      assert.equal(value('email'), '');
    }
    assert.deepEqual(f.calls.map(call => call.name), ['password']);
    assert.deepEqual(f.receiptRequests, []);
  }
});

test('the new reset action uses one guarded request and the same neutral result for both credentials failures', async () => {
  for (const code of ['form_identifier_not_found', 'form_password_incorrect']) {
    const missing = code === 'form_identifier_not_found';
    const pending = deferred();
    const f = fixture({mode: 'sign-in', methods: {
      password: () => ({error: {code}}), reset: () => pending.promise,
      create: () => ({error: missing ? {code} : null}),
    }});
    f.credentials(); await f.submit(); f.render();
    const reset = f.button('resetPassword');
    reset.props.onClick(); reset.props.onClick(); f.render();
    assert.deepEqual(f.calls.map(c => c.name), ['password', 'reset']);
    pending.resolve({error: null}); await settleActions(); f.render();
    assert.deepEqual(f.calls.map(c => c.name), ['password', 'reset', 'create', ...missing ? [] : ['reset.sendCode']]);
    assert.deepEqual(f.calls[2].params, {identifier: 'member@example.invalid'});
    assert.ok(verificationInput(f));
    assert.ok(f.text().includes(f.t('auth.neutralReset')));
    assert.equal(f.button('resetPassword'), undefined);
    assert.equal(f.link('createAccount'), undefined);
  }
});

test('credential help stays specific to the rejected password attempt and clears on retry', async () => {
  for (const code of ['network_timeout', 'too_many_requests', 'form_password_pwned', 'form_password_not_set', 'unknown']) {
    let attempt = 0;
    const f = fixture({mode: 'sign-in', methods: {password: () => ({error: {code: attempt++ ? code : 'form_password_incorrect'}})}});
    f.credentials(); await f.submit(); f.render();
    f.setLocale('en');
    assert.deepEqual(f.alerts(), [f.t('auth.credentialsError')]);
    assert.ok(f.button('resetPassword'));
    await f.submit(); f.render();
    assert.ok(f.button('forgotPassword'));
    assert.equal(f.button('resetPassword'), undefined);
    assert.equal(f.link('createAccount'), undefined);
  }
  const f = fixture({mode: 'sign-in', methods: {'signin.sendEmailCode': () => ({error: {code: 'form_identifier_not_found'}})}});
  f.credentials(); f.button('emailSignIn').props.onClick(); await settleActions(); f.render();
  assert.equal(f.button('resetPassword'), undefined);
  assert.equal(f.link('createAccount'), undefined);
  assert.deepEqual(f.calls.map(c => c.name), ['signin.sendEmailCode']);
});

for (const locale of locales) {
  for (const [strategy, sendMethod, successKey] of mfaCodeChannels) {
    const visibleSuccessKey = successKey;
    test(`${locale}: ${strategy} resend blocks same-render duplicates, clears the code only on success, and permits retry`, async () => {
      const pending = deferred();
      let sends = 0;
      const f = fixture({mode: 'sign-in', locale, methods: {
        password: (_params, resource) => {
          resource.status = 'needs_client_trust';
          resource.supportedSecondFactors = [{strategy}];
          return {error: null};
        },
        [sendMethod]: () => ++sends === 2 ? pending.promise : {error: null},
      }});
      f.credentials(); await f.submit(); f.render();
      f.fill('text', '123456');
      const resend = f.button('sendNewCode').props.onClick;
      resend();
      resend(); // The same closure still sees fetchStatus=idle and submitting=false.
      assert.equal(sends, 2, 'one initial code and one in-flight resend');
      f.render();
      assert.equal(f.button('sendNewCode').props.disabled, true);
      assert.equal(f.nodes().find(node => node.type === 'button' && node.props.type === 'submit').props.disabled, true);
      assert.equal(verificationInput(f).props.value, '123456', 'pending delivery does not discard the old code');
      assert.equal(f.nodes().filter(node => node.props?.role === 'status').length, 0);
      f.button('sendNewCode').props.onClick();
      await f.submit();
      assert.equal(sends, 2, 'rerenders and another verification event cannot bypass the lock');
      assert.equal(f.calls.filter(call => call.name.startsWith('mfa.verify')).length, 0);

      pending.resolve({error: null});
      await settleActions(); f.render();
      assert.equal(verificationInput(f).props.value, '');
      assert.equal(f.button('sendNewCode').props.disabled, false);
      assert.deepEqual(f.alerts(), []);
      assert.deepEqual(f.nodes().filter(node => node.props?.role === 'status').map(node => node.props.children), [f.t(visibleSuccessKey)]);

      f.fill('text', '654321');
      f.button('sendNewCode').props.onClick();
      await settleActions(); f.render();
      assert.equal(sends, 3, 'a completed request releases the synchronous lock');
      assert.equal(verificationInput(f).props.value, '');
      assert.equal(f.button('sendNewCode').props.disabled, false);
      assert.deepEqual(f.calls.map(call => call.name), ['password', sendMethod, sendMethod, sendMethod]);
      assert.deepEqual(f.navigation, []);
    });

    for (const failure of ['returned', 'thrown']) {
      test(`${locale}: ${strategy} ${failure} resend failure preserves the code, shows no success, and unlocks retry`, async () => {
        let sends = 0;
        const f = fixture({mode: 'sign-in', locale, methods: {
          password: (_params, resource) => {
            resource.status = 'needs_second_factor';
            resource.supportedSecondFactors = [{strategy}];
            return {error: null};
          },
          [sendMethod]: () => {
            sends += 1;
            if (sends !== 2) return {error: null};
            if (failure === 'thrown') throw new TypeError('Failed to fetch');
            return {error: {code: 'too_many_requests', longMessage: 'PRIVATE provider information'}};
          },
        }});
        f.credentials(); await f.submit(); f.render();
        f.fill('text', '123456');
        f.button('sendNewCode').props.onClick();
        await settleActions(); f.render();
        assert.equal(sends, 2);
        assert.equal(verificationInput(f).props.value, '123456');
        assert.deepEqual(f.alerts(), [f.t(failure === 'thrown' ? 'auth.connectionError' : 'auth.tooManyAttempts')]);
        assert.equal(f.nodes().filter(node => node.props?.role === 'status').length, 0, 'no stale or new sent confirmation after failure');
        assert.doesNotMatch(f.text(), /PRIVATE provider information/);
        assert.equal(f.button('sendNewCode').props.disabled, false);
        assert.equal(f.nodes().find(node => node.type === 'button' && node.props.type === 'submit').props.disabled, false);

        f.button('sendNewCode').props.onClick();
        await settleActions(); f.render();
        assert.equal(sends, 3, 'both returned and thrown failures release the lock');
        assert.equal(verificationInput(f).props.value, '');
        assert.deepEqual(f.alerts(), []);
        assert.deepEqual(f.nodes().filter(node => node.props?.role === 'status').map(node => node.props.children), [f.t(visibleSuccessKey)]);
        assert.deepEqual(f.calls.map(call => call.name), ['password', sendMethod, sendMethod, sendMethod]);
        assert.deepEqual(f.navigation, []);
      });
    }
  }
}

for (const [strategy, sendMethod, verifyMethod] of [
  ['email_code', 'mfa.sendEmailCode', 'mfa.verifyEmailCode'],
  ['phone_code', 'mfa.sendPhoneCode', 'mfa.verifyPhoneCode'],
]) {
  test(`${strategy} cannot resend while the existing code is being verified, even before rerender`, async () => {
    const pending = deferred();
    const f = fixture({mode: 'sign-in', methods: {
      password: (_params, resource) => {
        resource.status = 'needs_second_factor';
        resource.supportedSecondFactors = [{strategy}];
        return {error: null};
      },
      [verifyMethod]: () => pending.promise,
    }});
    f.credentials(); await f.submit(); f.render();
    f.fill('text', '123456');
    const verification = f.submit();
    f.button('sendNewCode').props.onClick();
    assert.deepEqual(f.calls.map(call => call.name), ['password', sendMethod, verifyMethod]);
    assert.equal(verificationInput(f).props.value, '123456');
    pending.resolve({error: {code: 'form_code_incorrect'}});
    await verification; f.render();
    f.button('sendNewCode').props.onClick();
    await settleActions(); f.render();
    assert.deepEqual(f.calls.map(call => call.name), ['password', sendMethod, verifyMethod, sendMethod]);
    assert.equal(verificationInput(f).props.value, '');
    assert.deepEqual(f.navigation, []);
  });
}

for (const [strategy, verifyMethod] of [['totp', 'mfa.verifyTOTP'], ['backup_code', 'mfa.verifyBackupCode']]) {
  test(`${strategy} keeps verification available without offering or sending a replacement code`, async () => {
    const f = fixture({mode: 'sign-in', methods: {
      password: (_params, resource) => {
        resource.status = 'needs_second_factor';
        resource.supportedSecondFactors = [{strategy}];
        return {error: null};
      },
      [verifyMethod]: () => ({error: {code: 'form_code_incorrect'}}),
    }});
    f.credentials(); await f.submit(); f.render();
    assert.equal(f.button('sendNewCode'), undefined);
    f.fill('text', strategy === 'totp' ? '123456' : 'backup-code');
    await f.submit(); f.render();
    assert.deepEqual(f.calls.map(call => call.name), ['password', verifyMethod]);
    assert.deepEqual(f.alerts(), [f.t('auth.codeIncorrect')]);
    assert.equal(f.navigation.length, 0);
  });
}

for (const code of ['password_reset_required', 'password_too_long_needs_reset']) {
  test(`${code}: the actual sign-in form explains the required change and keeps recovery actions available`, async () => {
    const f = fixture({mode: 'sign-in', methods: {password: () => ({error: {errors: [{code}]}})}});
    f.credentials(); await f.submit(); f.render();
    assert.deepEqual(f.alerts(), [f.t('auth.passwordChangeRequired')]);
    assert.ok(f.button('forgotPassword'));
    assert.ok(f.button('emailSignIn'));
    assert.deepEqual(f.calls.map(call => call.name), ['password']);
    assert.equal(f.navigation.length, 0);
  });
}

test('a registration password matching the identifier shows password requirements without sending a code', async () => {
  const f = fixture({methods: {password: () => ({error: {code: 'form_password_matches_identifier'}})}});
  f.credentials(); await f.submit(); f.render();
  assert.deepEqual(f.alerts(), [f.t('auth.passwordRequirements')]);
  assert.deepEqual(f.calls.map(call => call.name), ['password']);
});

test('password validation failure means incorrect credentials for sign-in and requirements for a new password', async () => {
  for (const mode of ['sign-in', 'sign-up']) {
    const f = fixture({mode, methods: {password: () => ({error: {code: 'form_password_validation_failed'}})}});
    f.credentials(); await f.submit(); f.render();
    assert.deepEqual(f.alerts(), [f.t(mode === 'sign-in' ? 'auth.credentialsError' : 'auth.passwordRequirements')]);
  }
  const f = fixture({mode: 'sign-in', initialStatus: 'needs_new_password', methods: {'reset.submitPassword': () => ({error: {code: 'form_password_validation_failed'}})}});
  f.fill('reset-new-password', 'new-fixture-passphrase');
  f.fill('reset-confirm-password', 'new-fixture-passphrase');
  await f.submit(); f.render();
  assert.ok(f.text().includes(f.t('auth.passwordRequirements')));
  assert.ok(f.button('savePassword'));
  assert.equal(f.calls.filter(call => call.name === 'finalize').length, 0);
});

test('registration completion is observed only at the confirmed session navigation, not on an attempt or pending task',async()=>{
 for(const scenario of ['success','rejected','pending']){
  const f=fixture({methods:{password:async(_params,resource)=>{resource.status='complete';return {error:scenario==='rejected'?{code:'form_identifier_exists'}:null}},finalize:async params=>{await params.navigate({session:{currentTask:scenario==='pending'?{key:'choose-organization'}:null},decorateUrl:url=>url});return {error:null}}}});
  f.credentials();await f.submit();f.render();
  assert.equal(f.observations.filter(x=>x.event==='setup_submitted').length,1);
  assert.equal(f.observations.filter(x=>x.event==='setup_completed').length,scenario==='success'?1:0,scenario);
  assert.ok(!JSON.stringify(f.observations).includes('member@example.invalid'));
 }
});


test('explicit password recovery starts with email only and does not send a code on render',async()=>{
 const f=fixture({mode:'sign-in',recovery:true});
 assert.ok(f.nodes().some(n=>n.type==='input'&&n.props.type==='email'));
 assert.ok(!f.nodes().some(n=>n.type==='input'&&n.props.type==='password'));
 assert.equal(f.calls.length,0);
 await f.submit();f.render();assert.equal(f.calls.length,0);assert.match(f.text(),/E-Mail/);
 f.button('backSignIn').props.onClick();f.render();assert.ok(f.nodes().some(n=>n.type==='input'&&n.props.type==='password'));
});

for (const locale of locales) {
  test(`${locale}: registration requires explicit unchecked terms and separate privacy information`, async () => {
    const f = fixture({locale}); f.credentials({acceptTerms:false});
    const checkbox = f.nodes().find(n=>n.props?.id==='registration-terms');
    assert.equal(checkbox.props.checked,false); assert.equal(checkbox.props.required,true);
    assert.equal(f.button('createAccount').props.disabled,true);
    const links=f.nodes().filter(n=>n.type==='a');
    for(const href of ['/agb','/datenschutz']) assert.equal(links.filter(n=>n.props.href===href).length,1);
    await f.submit(); f.render(); assert.equal(f.calls.length,0); assert.equal(f.receiptRequests.length,0);
    f.checkTerms(); assert.equal(f.button('createAccount').props.disabled,false);
    f.resource.unsafeMetadata={existing:'retained'};
    await f.submit(); f.render();
    assert.equal(f.calls[0].params.legalAccepted,true);
    assert.deepEqual(f.calls[0].params.unsafeMetadata,{existing:'retained',[registrationTerms.REGISTRATION_TERMS_METADATA_KEY]:'synthetic-signed-receipt'});
    assert.deepEqual(f.receiptRequests,[{accepted:true,version:registrationTerms.REGISTRATION_TERMS_VERSION,email:'member@example.invalid',locale}]);
  });
}
test('receipt failures preserve form input and never create an account or send a code',async()=>{
 for(const response of [()=>Response.json({code:'unavailable'},{status:503}),()=>Response.json({receipt:null}),()=>{throw Error('offline')}]){
  const f=fixture({receiptResponse:response}); f.credentials(); await f.submit(); f.render();
  assert.equal(f.calls.length,0);assert.equal(f.receiptRequests.length,1);
  assert.equal(f.button('createAccount').props.disabled,false);
  assert.deepEqual(f.alerts(),[f.t('auth.registrationError')]);
  assert.equal(f.nodes().find(n=>n.props?.id==='registration-terms').props.checked,true);
 }
});
test('an in-flight receipt is locked against duplicate submission before Clerk is called',async()=>{
 const pending=deferred(); const f=fixture({receiptResponse:()=>pending.promise}); f.credentials();
 const first=f.submit(); await f.submit(); f.render(); await f.submit();
 assert.equal(f.receiptRequests.length,1);assert.equal(f.calls.length,0);
 assert.equal(f.nodes().find(n=>n.props?.id==='registration-terms').props.disabled,true);
 pending.resolve(Response.json({receipt:'signed'}));await first;f.render();assert.equal(f.calls.filter(c=>c.name==='password').length,1);
});
test('normal sign-in does not request renewed agreement',async()=>{
 const f=fixture({mode:'sign-in'});assert.equal(f.nodes().filter(n=>n.props?.type==='checkbox').length,0);
 f.credentials();await f.submit();assert.equal(f.receiptRequests.length,0);assert.equal(f.calls[0].name,'password');
});
test('returning to registration clears the prior checkbox; changing language never submits',async()=>{
 const f=fixture();f.credentials();for(const locale of locales)f.setLocale(locale);assert.equal(f.receiptRequests.length,0);
 await f.submit();f.render();const reset=f.button('changeEmail');assert.ok(reset);reset.props.onClick();await new Promise(resolve=>setImmediate(resolve));f.render();
 assert.equal(f.nodes().find(n=>n.props?.id==='registration-terms').props.checked,false);
});

test('a failed first send stays on the code screen, retries without a second signup and clears stale input',async()=>{
  let sends=0;
  const f=fixture({methods:{'signup.sendEmailCode':()=>({error:++sends===1?{code:'network_error'}:null})}});
  f.credentials(); await f.submit(); f.render();
  assert.equal(f.alerts().length,1);
  assert.ok(f.text().includes('member@example.invalid'));
  assert.ok(f.text().includes(f.t('auth.spamHint')));
  f.fill('text','123456');
  const retry=f.button('resendCode').props.onClick;
  retry(); retry(); await settleActions(); f.render();
  assert.deepEqual(f.calls.map(c=>c.name),['password','signup.sendEmailCode','signup.sendEmailCode']);
  assert.deepEqual(f.daily, ['started', 'requested']);
  assert.equal(verificationInput(f).props.value,'');
  assert.equal(f.alerts().length,0);
  assert.equal(f.nodes().filter(n=>n.props?.role==='status').length,1);
  assert.ok(f.text().includes(f.t('auth.retrySeconds',{seconds:30})));
  f.button('changeEmail').props.onClick(); await settleActions(); f.render();
  assert.equal(f.nodes().find(n=>n.props?.type==='password').props.value,'');
});

test('restore a real, pending Clerk password registration without another send, allow changing email',async()=>{
  const f=fixture({loaded:false});
  Object.assign(f.resource,{id:'attempt',emailAddress:'test@example.invalid',hasPassword:true,unverifiedFields:['email_address']});
  f.setLoaded(true);
  assert.ok(verificationInput(f));assert.equal(f.calls.length,0);
  f.button('changeEmail').props.onClick();await settleActions();f.render();
  assert.equal(verificationInput(f),undefined);
  assert.equal(f.nodes().find(n=>n.props?.type==='email').props.value,'test@example.invalid');
});

test('a failed resend keeps the existing code without displaying a sent status',async()=>{
  const f=fixture({methods:{'signup.sendEmailCode':()=>{throw new TypeError('Failed to fetch')}}});
  Object.assign(f.resource,{id:'attempt',emailAddress:'test@example.invalid',hasPassword:true,unverifiedFields:['email_address']});
  f.render();f.fill('text','123456');f.button('resendCode').props.onClick();await settleActions();f.render();
  assert.equal(f.alerts().length,1);assert.equal(verificationInput(f).props.value,'123456');
  assert.equal(f.nodes().filter(n=>n.props?.role==='status').length,0);
  assert.equal(f.button('resendCode').props.disabled,false);
});

test('passkey completion respects pending MFA and allows an authenticator instead of a missing email',async()=>{
  const f=fixture({mode:'sign-in',methods:{passkey:(_,r)=>{r.status='needs_second_factor';r.supportedSecondFactors=[{strategy:'email_code'},{strategy:'totp'}];return {error:null}}}});
  await f.nodes().find(n=>n.type==='auth-options').props.onPasskey(); await settleActions(); f.render();
  assert.equal(f.button('authenticatorCode').props.disabled,false);
  f.button('authenticatorCode').props.onClick();await settleActions();f.render();
  f.fill('text','123456');await f.submit();
  assert.deepEqual(f.calls.map(c=>c.name).slice(0,3),['passkey','mfa.sendEmailCode','mfa.verifyTOTP']);
  assert.equal(f.navigation.length,0);
});

test('passkey cancel does not navigate, submit a password, send a code or leak provider errors',async()=>{
  const f=fixture({mode:'sign-in',methods:{passkey:()=>{throw Error('private')}}});
  await f.nodes().find(n=>n.type==='auth-options').props.onPasskey(); await settleActions(); f.render();
  assert.deepEqual(f.alerts(),[f.t('auth.passkeyFailed')]);assert.equal(f.navigation.length,0);
  assert.deepEqual(f.calls.map(c=>c.name),['passkey']);
  assert.equal(f.nodes().find(n=>n.props?.type==='submit').props.disabled,false);
});

test('both entry forms check existing social identity first and never create on provider click',async()=>{
  for(const mode of ['sign-up','sign-in'])for(const provider of authOptions.socialStrategies){
    const f=fixture({mode});
    await f.nodes().find(n=>n.type==='auth-options').props.onProvider(provider);
    assert.deepEqual(f.calls.map(c=>c.name),['sso']);
    assert.equal(f.calls[0].params.strategy,provider);
    assert.match(f.calls[0].params.redirectCallbackUrl,/^\/sign-in\/provider\?/);
    assert.equal(f.receiptRequests.length,0);
  }
});

test('a passkey-only second factor is explicit, verifies with Clerk and cannot be skipped', async () => {
  const f=fixture({mode:'sign-in', methods:{
    password:(_,r)=>{r.status='needs_second_factor';r.supportedSecondFactors=[{strategy:'passkey'}];return {error:null}},
    'mfa.passkey':(_,r)=>{r.status='complete';return {error:null}}
  }});
  f.credentials();await f.submit();f.render();
  assert.equal(verificationInput(f),undefined);
  assert.deepEqual(f.calls.map(c=>c.name),['password']);
  await f.button('usePasskey').props.onClick();
  assert.deepEqual(f.calls.map(c=>c.name),['password','mfa.passkey','finalize']);
});

test('a required passkey on an unsupported device explains the browser requirement and permits restart only', async () => {
  for (const resumeChallenge of [false, true]) {
    const f = fixture({mode: 'sign-in', resumeChallenge, passkeySupported: () => false,
      initialStatus: resumeChallenge ? 'needs_second_factor' : 'needs_identifier',
      methods: {password: (_, r) => {r.status = 'needs_second_factor'; return {error: null}}}});
    f.resource.supportedSecondFactors = [{strategy: 'passkey'}];
    if (!resumeChallenge) {f.credentials(); await f.submit();}
    f.render();
    assert.equal(f.button('usePasskey'), undefined);
    assert.equal(verificationInput(f), undefined);
    assert.deepEqual(f.alerts(), [f.t('auth.passkeyBrowser')]);
    await f.submit();
    await f.button('backSignIn').props.onClick();
    await new Promise(resolve => setImmediate(resolve));
    f.render();
    assert.ok(f.button('signIn'));
    assert.deepEqual(f.navigation, []);
    assert.deepEqual(f.calls.map(c => c.name), resumeChallenge ? ['reset'] : ['password', 'reset']);
  }
});

test('a stale passkey action cannot run after support changes and an offered authenticator still works', async () => {
  let supported = true;
  const f = fixture({mode: 'sign-in', passkeySupported: () => supported, methods: {
    password: (_, r) => {r.status = 'needs_second_factor'; r.supportedSecondFactors = [{strategy:'passkey'}, {strategy:'totp'}]; return {error:null}},
    'mfa.verifyTOTP': (_, r) => {r.status = 'complete'; return {error:null}},
  }});
  f.credentials(); await f.submit(); f.render();
  const stale = f.button('usePasskey').props.onClick;
  supported = false;
  await stale(); f.render();
  assert.equal(f.button('usePasskey'), undefined);
  assert.deepEqual(f.alerts(), []);
  assert.deepEqual(f.calls.map(c => c.name), ['password']);
  f.fill('text', '123456'); await f.submit();
  assert.deepEqual(f.calls.map(c => c.name), ['password', 'mfa.verifyTOTP', 'finalize']);
});

const alertOrStatus = (f, role) => f.nodes().filter(n => n.props?.role === role).map(n => n.props.children);
const formInput = (f, type) => f.nodes().find(n => n.type === 'input' && n.props.type === type);
async function clickAction(f, key) {
  const button = f.button(key);
  assert.ok(button, key);
  assert.ok(!button.props.disabled, key);
  await button.props.onClick();
  await settleActions();
  f.render();
}

for (const mode of ['sign-in', 'sign-up']) {
  test(mode + ': the service readiness flag and the auth hook must both be ready', async () => {
    const f = fixture({mode});
    const notice = () => f.nodes().find(n => n.type === 'auth-service-notice').props.waiting;
    f.credentials(); f.setServiceLoaded(false);
    assert.equal(notice(), true);
    await f.submit();
    assert.deepEqual(f.calls, []);
    assert.deepEqual(f.receiptRequests, []);
    f.setServiceLoaded(true);
    assert.equal(notice(), false);
    assert.equal(formInput(f, 'email').props.value, 'member@example.invalid');
  });

  test(mode + ': malformed email cannot start a request or request a receipt', async () => {
    const f = fixture({mode});
    f.credentials();
    for (const value of ['user@@example.invalid', 'user@example..invalid', 'user@.invalid', 'user name@example.invalid']) {
      f.fill('email', value);
      await f.submit(); f.render();
      assert.deepEqual(f.alerts(), [f.t('auth.invalidEmail')]);
      if (mode === 'sign-in') {
        await clickAction(f, 'emailSignIn');
        assert.deepEqual(f.alerts(), [f.t('auth.invalidEmail')]);
        await clickAction(f, 'forgotPassword');
        assert.deepEqual(f.alerts(), [f.t('auth.invalidEmail')]);
      }
    }
    assert.deepEqual(f.calls, []);
    assert.deepEqual(f.receiptRequests, []);
  });

  test(mode + ': verification, failed confirmation and resend update in the current locale', async () => {
    const signup = mode === 'sign-up';
    const f = fixture({mode, locale: 'en', methods: {
      [signup ? 'signup.verifyEmailCode' : 'signin.verifyEmailCode']: () => ({error: {code:'form_code_expired'}}),
    }});
    f.credentials();
    if (signup) { await f.submit(); f.render(); }
    else await clickAction(f, 'emailSignIn');
    for (const locale of locales) {
      f.setLocale(locale);
      assert.deepEqual(alertOrStatus(f, 'status'), [f.t(signup ? 'auth.accountCreated' : 'Ui.text_84e09ad283b71c')]);
    }
    f.fill('text', '123456'); await f.submit(); f.render();
    for (const locale of locales) {
      f.setLocale(locale);
      assert.deepEqual(f.alerts(), [f.t('auth.codeExpired')]);
      assert.equal(verificationInput(f).props.value, '123456');
    }
    if (signup) f.advanceSeconds(30);
    await clickAction(f, signup ? 'resendCode' : 'sendNewCode');
    assert.equal(verificationInput(f).props.value, '');
    assert.deepEqual(f.alerts(), []);
    f.setLocale('fr');
    assert.deepEqual(alertOrStatus(f, 'status'), [f.t(signup ? 'Ui.text_2e266434078269' : 'Ui.text_84e09ad283b71c')]);
    assert.deepEqual(f.navigation, []);
  });
}

test('sign-in rejects an empty password locally and preserves existing short or untrimmed passwords', async () => {
  const f = fixture({mode:'sign-in'});
  f.fill('email', 'member@example.invalid');
  await f.submit(); f.render();
  for (const locale of locales) {
    f.setLocale(locale);
    assert.deepEqual(f.alerts(), [f.t('auth.enterPassword')]);
    assert.equal(formInput(f, 'password').props['aria-invalid'], true);
  }
  assert.deepEqual(f.calls, []);
  f.fill('password', ' a ');
  assert.deepEqual(f.alerts(), []);
  await f.submit(); f.render();
  assert.equal(f.calls[0].params.password, ' a ');
  assert.deepEqual(f.calls.map(c => c.name), ['password']);
});

test('a pending registration can be resumed from sign-in without submitting or disclosing the address', () => {
  const f = fixture({mode:'sign-in'});
  assert.equal(f.link('resume'), undefined);
  Object.assign(f.resource, {id:'pending', emailAddress:'pending@example.invalid', hasPassword:true, unverifiedFields:['email_address']});
  f.render();
  assert.equal(f.link('resume').props.href, '/sign-up');
  assert.doesNotMatch(f.text(), /pending@/);
  f.openRegistration();
  assert.ok(verificationInput(f));
  assert.deepEqual(f.calls, []);
  assert.deepEqual(f.receiptRequests, []);
});

for (const route of ['email-code', 'password-mfa', 'recovery', 'registration']) {
  test(route + ': editing during submission cannot change the verification address', async () => {
    const pending = deferred();
    const target = route === 'email-code' ? 'signin.sendEmailCode' : route === 'recovery' ? 'reset.sendCode' : 'password';
    const f = fixture({mode:route === 'registration' ? 'sign-up' : 'sign-in', recovery:route === 'recovery',
      methods:{[target]:async (_,resource) => {
        if (route === 'password-mfa') {
          resource.status = 'needs_client_trust';
          resource.supportedSecondFactors = [{strategy:'email_code'}];
        }
        return pending.promise;
      }}});
    if (route === 'recovery') f.fill('email', 'member@example.invalid');
    else f.credentials();
    const oldField = formInput(f, 'email');
    const start = route === 'email-code' ? f.button('emailSignIn').props.onClick() : f.submit();
    await settleActions(); f.render();
    assert.equal(formInput(f, 'email').props.readOnly, true);
    oldField.props.onChange({target:{value:'changed@example.invalid'}});
    f.fill('email', '');
    assert.equal(formInput(f, 'email').props.value, 'member@example.invalid');
    if (route === 'recovery') {
      assert.equal(f.button('backSignIn').props.disabled, true);
      f.button('backSignIn').props.onClick(); f.render();
      assert.equal(formInput(f, 'password'), undefined);
    }
    pending.resolve({error:null}); await start; await settleActions(); f.render();
    assert.ok(verificationInput(f));
    if (route !== 'recovery') assert.match(f.text(), /member@example\.invalid/);
    if (route === 'email-code' || route === 'recovery') {
      await clickAction(f, route === 'recovery' ? 'alternativeSignIn' : 'sendNewCode');
      assert.equal(f.calls.at(-1).params.emailAddress, 'member@example.invalid');
    }
  });
}

test('recovery returns to credentials in one click on either route and preserves the cooldown', async () => {
  for (const recovery of [true,false]) {
    const f = fixture({mode:'sign-in',recovery});
    if (!recovery) await clickAction(f, 'forgotPassword');
    f.fill('email','member@example.invalid'); await f.submit(); await settleActions(); f.render();
    await clickAction(f, 'backSignIn');
    assert.ok(formInput(f, 'password'));
    assert.equal(f.button('backSignIn'), undefined);
    assert.equal(f.button('forgotPassword'), undefined);
    assert.ok(f.text().includes(f.t('auth.retrySeconds',{seconds:30})));
    f.advanceSeconds(30);
    assert.ok(f.button('forgotPassword'));
    assert.deepEqual(f.calls.map(c=>c.name), ['reset','create','reset.sendCode','reset']);
  }
});

test('recovery resend uses identical neutral feedback, code clearing and countdown on each provider result', async () => {
  for (const outcome of ['sent','create','reset.sendCode','rejected']) {
    const methods = outcome === 'sent' ? {} : {[outcome === 'rejected' ? 'create' : outcome]: () => {
      const error = {code:'form_identifier_not_found'};
      if (outcome === 'rejected') throw error;
      return {error};
    }};
    const f = fixture({mode:'sign-in',methods});
    f.credentials(); await clickAction(f,'forgotPassword');
    for (let i=0;i<2;i++) {
      assert.deepEqual(alertOrStatus(f,'status'),[f.t('auth.neutralReset')]);
      assert.equal(verificationInput(f).props.value,'');
      assert.ok(f.text().includes(f.t('auth.requestSeconds',{seconds:30})));
      f.fill('text','123456'); f.advanceSeconds(30);
      if (!i) await clickAction(f, 'requestCode');
    }
    assert.deepEqual(f.navigation,[]);
  }
});

test('recovery throttle counts down on the disabled button without a stale field error', async () => {
  const f = fixture({mode:'sign-in',recovery:true,methods:{create:()=>({error:{code:'too_many_requests'}})}});
  f.fill('email','member@example.invalid'); await f.submit(); await settleActions(); f.render();
  const button = () => f.nodes().find(n=>n.type==='button' && n.props.type==='submit');
  assert.equal(button().props.disabled,true);
  await f.submit(); await settleActions(); f.render();
  assert.deepEqual(f.calls.map(c=>c.name), ['reset','create']);
  f.advanceSeconds(3);
  assert.equal(button().props.children, f.t('auth.retrySeconds',{seconds:27}));
  f.advanceSeconds(27);
  assert.equal(button().props.disabled,false);
  assert.equal(f.nodes().some(n=>n.props?.id==='reset-email-error'),false);
});

test('abandoning a password change clears both values and visibility flags even on the next request', async () => {
  const f = fixture({mode:'sign-in',methods:{
    password:(_,r)=>{r.status='needs_new_password';return {error:null}},
    reset:(_,r)=>{r.status='needs_identifier';return {error:null}},
  }});
  f.credentials(); await f.submit(); f.render();
  for (const field of ['reset-new-password','reset-confirm-password']) f.fill(field,'temporary');
  for (const toggle of f.nodes().filter(n=>n.props?.['aria-pressed']===false)) toggle.props.onClick();
  f.render();
  assert.equal(f.nodes().filter(n=>n.props?.['aria-pressed']===true).length,2);
  await clickAction(f,'cancelSignIn');
  f.credentials(); await f.submit(); f.render();
  const fields=f.nodes().filter(n=>n.props?.autoComplete==='new-password');
  assert.deepEqual(fields.map(n=>[n.props.type,n.props.value]),[['password',''],['password','']]);
});

test('a rejected local restart reports a translated error and allows a retry', async () => {
  let first=true;
  const f=fixture({mode:'sign-in',methods:{reset:()=>{if(first){first=false;throw Error('PRIVATE')}return {error:null}}}});
  f.credentials(); await clickAction(f,'emailSignIn');
  await clickAction(f,'backSignIn'); f.setLocale('en');
  assert.deepEqual(f.alerts(),[f.t('auth.restartError')]);
  await clickAction(f,'backSignIn');
  assert.ok(f.button('signIn'));assert.deepEqual(f.alerts(),[]);
});

test('passkey verification never labels an unrelated typed address as the code recipient', async () => {
  for (const safeIdentifier of [undefined, 'u***@example.invalid']) {
    const f=fixture({mode:'sign-in',methods:{passkey:(_,r)=>{
      r.status='needs_second_factor';
      r.supportedSecondFactors=[{strategy:'email_code',safeIdentifier}];
      return {error:null};
    }}});
    f.credentials();
    f.nodes().find(n=>n.type==='auth-options').props.onPasskey();
    await settleActions(); f.render();
    assert.doesNotMatch(f.text(),/member@example\.invalid/);
    if (safeIdentifier) assert.ok(f.text().includes(safeIdentifier));
    assert.deepEqual(f.calls.map(c=>c.name), ['passkey','mfa.sendEmailCode']);
    assert.deepEqual(f.navigation,[]);
  }
});
