import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

const rulesContent = fs.readFileSync(new URL('./DRAFT_firestore.rules', import.meta.url), 'utf8');

test('Firestore rules enforce default-deny catch-all and Eight Pillars guards', () => {
  assert.match(rulesContent, /match \/\{document=\*\*\} \{\s*allow read, write: if false;\s*\}/);
  assert.match(rulesContent, /function isValidId\(id\)/);
  assert.match(rulesContent, /request\.auth\.token\.email_verified == true/);
  assert.match(rulesContent, /affectedKeys\(\)\.hasOnly\(/);
  assert.match(rulesContent, /keys\(\)\.hasAll\(/);
  assert.match(rulesContent, /keys\(\)\.hasOnly\(/);
  assert.match(rulesContent, /exists\(\/databases\/\$\(database\)\/documents\/canteens\/\$\(canteenId\)\)/);
});

test('Every blueprint collection has explicit match rules without blanket signed-in reads', () => {
  const requiredMatches = [
    'match /users/{userId}',
    'match /canteens/{canteenId}',
    'match /members/{memberId}',
    'match /products/{productId}',
    'match /dailyMenus/{menuId}',
    'match /bills/{billId}',
    'match /items/{itemId}',
    'match /dayClosings/{date}',
    'match /wasteRecords/{recordId}',
    'match /stockMovements/{movementId}',
  ];
  for (const m of requiredMatches) {
    assert.ok(rulesContent.includes(m), `Missing match block: ${m}`);
  }
  assert.ok(!/allow (read|list): if isSignedIn\(\);/.test(rulesContent), 'Found insecure blanket read');
});
