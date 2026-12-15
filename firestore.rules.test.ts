import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { BLUEPRINT_LIMITS, isValidEntityId } from './src/utils/scheduleText';

const rulesPath = path.resolve(process.cwd(), 'firestore.rules');
const blueprintPath = path.resolve(process.cwd(), 'firebase-blueprint.json');
const rulesSource = fs.readFileSync(rulesPath, 'utf8');
const blueprint = JSON.parse(fs.readFileSync(blueprintPath, 'utf8'));

test('firestore.rules starts with global default-deny and enforces verified writes', () => {
  assert.match(rulesSource, /match \/\{document=\*\*\} \{\s*allow read, write: if false;\s*\}/);
  assert.match(rulesSource, /request\.auth\.token\.email_verified == true/);
  assert.match(rulesSource, /incoming\(\)\.createdAt == request\.time/);
  assert.match(rulesSource, /incoming\(\)\.updatedAt == request\.time/);
});

test('every collection in firebase-blueprint.json has a matching security block', () => {
  const collectionNames = ['booklets', 'scheduleItems', 'keywordNotes', 'packingItems'];
  for (const name of collectionNames) {
    assert.ok(
      rulesSource.includes(`match /${name}/`),
      `Missing rules block for collection ${name}`
    );
  }
  assert.equal(Object.keys(blueprint.firestore).length, 4);
});

test('Dirty Dozen adversarial invariants are enforced in rules and client guards', () => {
  assert.match(rulesSource, /data\.ownerId == request\.auth\.uid/);
  assert.match(rulesSource, /incoming\(\)\.ownerId == existing\(\)\.ownerId/);
  assert.match(rulesSource, /data\.keys\(\)\.hasOnly\(/);
  assert.match(rulesSource, /affectedKeys\(\)\.hasOnly\(/);
  assert.doesNotMatch(rulesSource, /allow list:\s*if isSignedIn\(\);/);
  assert.match(rulesSource, /isBookletOwner\(bookletId\)/);
  assert.match(rulesSource, /data\.bookletId == bookletId/);
  assert.equal(isValidEntityId('a'.repeat(200)), false);
  assert.equal(isValidEntityId('bad$id'), false);
  assert.equal(BLUEPRINT_LIMITS.memoMax, 1000);
  assert.match(rulesSource, /data\.spotMemo\.size\(\) <= 1000/);
  assert.match(rulesSource, /data\.rules\.size\(\) <= 12/);
  assert.match(
    rulesSource,
    /allow update: if isVerifiedUser\(\)[\s\S]*?isValidPackingItem\(incoming\(\), bookletId\)/
  );
  assert.match(rulesSource, /'company'/);
  assert.match(rulesSource, /'resort'/);
  assert.deepEqual(blueprint.entities.Booklet.properties.templateId.enum, [
    'ensoku',
    'company',
    'shugaku',
    'family',
    'oshikatsu',
    'solo',
  ]);
  assert.deepEqual(blueprint.entities.Booklet.properties.coverPreset.enum, [
    'kamakura',
    'resort',
    'kyoto',
    'onsen',
    'mountain',
    'cafe',
  ]);
});

