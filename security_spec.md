# YOSBROS ROYALE Cloud Save Security Specification

## 1. Data Invariants
1. Every `/users/{userId}` document belongs exclusively to `request.auth.uid == userId` with `request.auth.token.email_verified == true`.
2. Zero PII (`email`, `photoURL`) is stored in `/users/{userId}`; PII lives solely in `/users/{userId}/private/info`.
3. `ownerId` and `createdAt` are immutable after creation; `createdAt` / `updatedAt` must equal `request.time`.
4. All arrays (`ownedCosmetics`, `claimedFreeTiers`, `claimedPremiumTiers`) are strictly bounded (`<= 200` / `<= 120`) with first-element type validation.
5. No `allow list` rules exist on `/users` or `/users/{userId}/private` to prevent user enumeration or scraping.
6. All document IDs are validated against `^[a-zA-Z0-9_\-]+$` with max length 128.
7. `/users/{userId}/private/info` creation requires `existsAfter(/databases/$(database)/documents/users/$(userId))` (Master Gate + Atomicity).

## 2. The "Dirty Dozen" Attack Payloads (All Must Yield `PERMISSION_DENIED`)
1. **Cross-User Read**: User A attempts `GET /users/userB`.
2. **Cross-User Write**: User A attempts `SET /users/userB` with `ownerId: "userA"`.
3. **Owner Spoofing**: User A creates `/users/userA` with `ownerId: "userB"`.
4. **Shadow Field Injection**: User A creates `/users/userA` including ghost field `isAdmin: true`.
5. **Unverified Email Write**: User with `email_verified: false` attempts `SET /users/userA`.
6. **PII Leak into Main Profile**: User A writes `email: "a@b.com"` into `/users/userA`.
7. **Timestamp Forgery**: User A creates `/users/userA` with client-provided `createdAt: 1700000000`.
8. **Immutable Field Tampering**: User A updates `/users/userA` changing `createdAt` or `ownerId`.
9. **Oversized Array Exhaustion**: User A writes `ownedCosmetics` with 250 elements (> 200).
10. **Array Element Poisoning**: User A writes `ownedCosmetics: [12345]`.
11. **Collection Enumeration**: User A runs `LIST /users`.
12. **ID Poisoning**: User A writes `/users/bad$id;drop` or 1.5KB junk ID.
