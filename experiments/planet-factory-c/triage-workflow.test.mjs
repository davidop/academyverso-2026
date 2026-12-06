import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {join} from 'node:path';

const root=process.env.TRIAGE_TEST_ROOT||process.cwd();
const read=path=>readFileSync(join(root,path),'utf8');

test('triage uses only the sanitized triggering issue body as untrusted data',()=>{
 const source=read('.github/workflows/cosmic-object-triage.md');
 assert.ok(/\$\{\{\s*steps\.sanitized\.outputs\.body\s*\}\}/.test(source),'sanitized activation body is bound into the prompt');
 assert.ok(/DATOS NO CONFIABLES/.test(source),'activation body is marked untrusted');
 assert.ok(/únicamente de la Issue desencadenante/.test(source),'scope remains limited to the triggering issue');
 assert.ok(/no leas otras Issues ni llames a `issue_read`/.test(source),'prompt forbids rereads of other or triggering issues');
});

test('unavailable triage input reports runtime incompleteness without semantic issue changes',()=>{
 const source=read('.github/workflows/cosmic-object-triage.md');
 const runtimeFailure=source.slice(source.indexOf('Si el cuerpo de activación'),source.indexOf('## Alcance de la aportación'));
 assert.ok(/report_incomplete/.test(runtimeFailure),'runtime gaps use report_incomplete');
 assert.ok(/No lo\s+clasifiques como rechazo o espera semántica/.test(runtimeFailure),'runtime gaps are not semantic outcomes');
 assert.ok(/no publiques marcadores, etiquetas\s+ni cambios en la Issue/.test(runtimeFailure),'runtime gaps do not mutate issue labels or body');
});

test('generated triage lock denies OIDC writes and is covered by the workflow permission audit',()=>{
 const lock=read('.github/workflows/cosmic-object-triage.lock.yml');
 assert.equal(/^\s*id-token:\s*write\b/m.test(lock),false,'compiled triage workflow must not gain OIDC write permission');
 assert.ok(/^\s*id-token:\s*none\b/m.test(lock),'compiled triage workflow explicitly denies OIDC permission');
 const audit=read('.github/workflows/planet-c-validate.yml');
 assert.ok(/\.github\/workflows\/cosmic-object-triage\.lock\.yml/.test(audit),'CI permission audit includes the triage lock');
 assert.ok(/\["activation","conclusion","safe_outputs"\]/.test(audit),'CI allowlist is scoped to generated safe-output jobs');
 assert.ok(/scope=="issues"/.test(audit),'CI allows only the intended issue-write permission on triage safe outputs');
});

test('compile CI uses the compiler version recorded by each workflow lock',()=>{
 const audit=read('.github/workflows/planet-c-validate.yml');
 const designLock=read('.github/workflows/planet-c-design.lock.yml');
 const buildLock=read('.github/workflows/planet-c-build.lock.yml');
 const reviewLock=read('.github/workflows/planet-c-review.lock.yml');
 const triageLock=read('.github/workflows/cosmic-object-triage.lock.yml');
 assert.match(buildLock,/"compiler_version":"v1\.4\.2"/);
 assert.match(reviewLock,/"compiler_version":"v1\.4\.2"/);
 assert.match(designLock,/"compiler_version":"v1\.4\.2"/);
 assert.match(triageLock,/"compiler_version":"v1\.2\.3"/);
 assert.match(audit,/gh extension install github\/gh-aw --pin v1\.4\.2/);
 assert.match(audit,/planet-c-\{build,review\}/);
 assert.match(audit,/planet-c-design\.md/);
 assert.ok(audit.indexOf('gh extension install github/gh-aw --pin v1.4.2') < audit.indexOf('gh aw compile .github/workflows/planet-c-design.md'));
 assert.match(audit,/generated_aw_oidc = \["planet-c-build\.lock\.yml","planet-c-review\.lock\.yml","planet-c-design\.lock\.yml"\]/,'permission audit must narrowly allow only the compiler-owned v1.4.2 activation/conclusion OIDC jobs');
 assert.match(audit,/gh extension install github\/gh-aw --pin v1\.2\.3/);
 assert.match(audit,/planet-c-design\.md/);
 assert.match(audit,/git diff --exit-code -- \.github\/aw\/actions-lock\.json \.github\/workflows\//);
 assert.match(audit,/planet-c-build\.lock\.yml/,'permission audit must include the v1.4.2 build lock');
 assert.match(audit,/planet-c-review\.lock\.yml/,'permission audit must include the v1.4.2 review lock');
 assert.match(audit,/\["activation","conclusion"\]\.include\?\(name\).*scope=="id-token"/s,'OIDC permission is limited to generated activation and conclusion jobs');
});

test('compile CI recompiles all Planet C and feature workflows with v1.4.2 before lock parity',()=>{
 const audit=read('.github/workflows/planet-c-validate.yml');
 const riskLock=read('.github/workflows/planet-feature-risk-decision.lock.yml');
 const intakeLock=read('.github/workflows/planet-feature-request-factory.lock.yml');
 assert.match(riskLock, /"compiler_version":"v1\.4\.2"/);
 assert.match(intakeLock, /"compiler_version":"v1\.4\.2"/);
 assert.match(audit, /planet-feature-\*\.md/);
 assert.match(audit, /planet-feature-factory\/\*\*/);
 assert.match(audit, /gh extension install github\/gh-aw --pin v1\.4\.2/);
 assert.match(audit, /planet-feature-\{haiku-review,implementation,request-factory,risk-decision\}/);
 assert.ok(audit.indexOf('gh extension install github/gh-aw --pin v1.4.2') < audit.indexOf('planet-c-{build,review}'), 'the v1.4.2 compiler is installed before compiling Planet C build and review');
 assert.ok(audit.indexOf('planet-c-{build,review}') < audit.indexOf('planet-c-design.md'), 'build and review compile before design');
 assert.ok(audit.indexOf('Committed locks and coordinator match their sources') > audit.indexOf('planet-feature-{haiku-review,implementation,risk-decision}'), 'lock freshness is checked after compiling feature workflows');
});
