# Security Specification — 旅のしおり (Firestore Rules TDD)

## 1. Data Invariants

1. **Ownership Isolation**: Every `booklet` belongs to a single verified Firebase Auth user (`ownerId == request.auth.uid`). No other authenticated or unauthenticated user may read, list, create, update, or delete a booklet or any of its subcollections.
2. **Master Gate Sync**: Every subcollection document (`scheduleItems`, `keywordNotes`, `packingItems`, `strokes`) MUST verify via `get(/databases/$(database)/documents/booklets/$(bookletId))` that the parent booklet exists and its `ownerId == request.auth.uid`.
3. **Immutability**: `ownerId`, `bookletId`, and `createdAt` can never be altered on update.
4. **Strict Temporal Integrity**: `createdAt == request.time` on create; `updatedAt == request.time` on create and update.
5. **Strict Volumetric & Schema Bounds**: Every string has explicit `.size()` limits matching `firebase-blueprint.json`, `rules` array is bounded to `<= 12` entries, all IDs match `^[a-zA-Z0-9_\-]+$` with `<= 128` chars, and no unexpected ghost fields are permitted.
6. **Verified Email Mandate**: Write operations require `request.auth.token.email_verified == true`.

## 2. The "Dirty Dozen" Adversarial Payloads

1. **Identity Spoofing on Create**: Creating `/booklets/b1` with `ownerId: "victim-uid"` while authenticated as `"attacker-uid"`. -> Must return `PERMISSION_DENIED`.
2. **Ghost / Shadow Field Injection**: Updating `/booklets/b1` with valid `title` plus an extra field `isAdmin: true`. -> Must return `PERMISSION_DENIED`.
3. **Unverified Email Write**: Creating `/booklets/b1` with `email_verified: false`. -> Must return `PERMISSION_DENIED`.
4. **Cross-Tenant List Scraping**: Querying `collection('booklets')` without `where('ownerId', '==', uid)` or reading another user's booklet. -> Must return `PERMISSION_DENIED`.
5. **Orphan Subcollection Create**: Creating `/booklets/nonexistent-id/scheduleItems/s1` when parent booklet does not exist. -> Must return `PERMISSION_DENIED`.
6. **Booklet ID Mismatch**: Creating `/booklets/b1/scheduleItems/s1` with payload `bookletId: "b2"`. -> Must return `PERMISSION_DENIED`.
7. **ID Poisoning**: Creating `/booklets/<200-char-invalid-id>` with spaces or `$` characters. -> Must return `PERMISSION_DENIED`.
8. **Immutable Field Tampering**: Updating `/booklets/b1` to change `ownerId` or `createdAt`. -> Must return `PERMISSION_DENIED`.
9. **Client Timestamp Forgery**: Creating `/booklets/b1` with a backdated `createdAt` not equal to `request.time`. -> Must return `PERMISSION_DENIED`.
10. **Denial-of-Wallet Oversized String**: Creating a `ScheduleItem` with `spotMemo` of 5,000 characters (`> 1000`). -> Must return `PERMISSION_DENIED`.
11. **Unbounded Array Abuse**: Updating `/booklets/b1` with 25 entries in `rules` (`> 12`). -> Must return `PERMISSION_DENIED`.
12. **Value Poisoning on Whitelisted Key**: Updating `/booklets/b1/packingItems/p1` with `checked: "yes"` (string instead of boolean). -> Must return `PERMISSION_DENIED`.
