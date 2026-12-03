# CanteenStat Security Specification (Phase 0 TDD)

## 1. Data Invariants
1. Every canteen document is owned by `request.auth.uid` (`ownerId == request.auth.uid`) and cannot be reassigned to another owner.
2. Every subcollection document (`products`, `dailyMenus`, `bills`, `billItems`, `dayClosings`, `wasteRecords`, `stockMovements`, `members`) belongs to a valid existing `canteenId` and carries `ownerId` matching the parent canteen's `ownerId`.
3. Only authenticated, email-verified users (`request.auth != null && request.auth.token.email_verified == true`) can read or write canteen data.
4. `users/{userId}` documents are strictly private to `userId == request.auth.uid`; users cannot escalate their own `role` field on update without owner authorization.
5. `list` queries on multi-tenant collections strictly filter `resource.data.ownerId == request.auth.uid` without relying on `get()` or client-side filtering.
6. Document IDs are validated via `isValidId(id)` (`^[a-zA-Z0-9_\-]+$`, max 128 chars) and all string fields enforce `.size()` upper bounds.
7. Closed `dayClosings` cannot be altered except through an explicit reopen action by the canteen owner/manager.

## 2. The "Dirty Dozen" Payloads (Expected: PERMISSION_DENIED)
1. **Unauthenticated read on `/canteens/c1/products`**: `request.auth == null`.
2. **Unverified email write on `/canteens/c1`**: `request.auth.token.email_verified == false`.
3. **Cross-tenant read/list on `/canteens/other_canteen/bills`**: `resource.data.ownerId != request.auth.uid`.
4. **Shadow field injection on Product create**: includes unexpected key `isVerified: true` alongside valid fields.
5. **Owner spoofing on Canteen create**: `ownerId: "victim_uid"` while `request.auth.uid == "attacker_uid"`.
6. **Privilege escalation on `/users/{uid}` update**: user updates `role` from `"cashier"` to `"owner"`.
7. **ID poisoning on Product create**: `productId = "a".repeat(200)` or `"bad/id$!"`.
8. **Type poisoning on Product price**: `price: "free"` (string instead of number) or `price: -50`.
9. **Oversized string DoS on Product name**: `name: "x".repeat(500)`.
10. **Orphaned subcollection write**: creating a bill under non-existent `/canteens/ghost_canteen/bills/b1`.
11. **Immutable field tampering on Bill update**: modifying `billNumber` or `createdAt` after bill creation.
12. **PII leak attempt**: User A calling `get` on `/users/userB_uid`.
