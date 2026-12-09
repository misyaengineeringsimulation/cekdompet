# Security Specification & Red Team Audit — KasKu Personal Finance

## 1. Data Invariants
1. **Strict Ownership**: Every document in `/users/{userId}` and its subcollections (`transactions`, `categoryBudgets`, `emailLogs`) belongs strictly to `userId == request.auth.uid` with `request.auth.token.email_verified == true`.
2. **Master Gate Relational Sync**: Subcollection writes (`transactions`, `categoryBudgets`, `emailLogs`) require `exists(/databases/$(database)/documents/users/$(userId))`.
3. **Zero Shadow Fields**: Every entity strictly validates `keys().hasAll(...) && keys().hasOnly(...)` on write and `affectedKeys().hasOnly(...)` on updates.
4. **Immutable Ownership & Timestamps**: `uid`/`ownerId`, `email` (on UserProfile), and `createdAt` cannot be modified after creation. All `createdAt`, `updatedAt`, and `sentAt` timestamps must equal `request.time`.
5. **PII Isolation**: User email and recipient settings reside exclusively inside `/users/{userId}` with `allow list: if false` and `allow get: if isOwner(userId)`.
6. **Temporal & Numeric Sanity**: `amount > 0`, `limitAmount >= 0`, `autoEmailDay` is integer `1..28`, `date` matches `YYYY-MM-DD`, `monthKey` matches `YYYY-MM`, and `monthKey == date[0:7]`.

## 2. The "Dirty Dozen" Attack Payloads (All Expected: PERMISSION_DENIED)
1. **Unauthenticated Read/Write**: Reading `/users/u1/transactions/t1` with `request.auth == null`.
2. **Unverified Email Bypass**: Creating a transaction with `request.auth.token.email_verified == false`.
3. **Cross-User Spoofing (Create)**: User `u2` creating `/users/u1/transactions/t1` with `ownerId: "u1"`.
4. **OwnerId Hijack**: User `u1` creating `/users/u1/transactions/t1` with `ownerId: "u2"`.
5. **Cross-User List Scraping**: User `u2` listing `/users/u1/transactions`.
6. **User Directory Enumeration**: User `u1` listing `/users` (`allow list: if false`).
7. **Shadow / Ghost Field Injection**: Creating a transaction with an extra field `isAdmin: true`.
8. **Negative or Zero Amount Poisoning**: Creating a transaction with `amount: -50000` or `amount: 0`.
9. **Oversized String DoW Attack**: Passing a 2,000-character string in `description`, `notes`, or `transactionId` path variable.
10. **Client Timestamp Forgery**: Creating a transaction with a forged past `createdAt` instead of `request.time`.
11. **Immutable Field Mutation**: Updating `ownerId` or `createdAt` on an existing transaction, or mutating `email` on `UserProfile`.
12. **Audit Log Tampering**: Updating or deleting an existing document in `/users/u1/emailLogs/{logId}`.
