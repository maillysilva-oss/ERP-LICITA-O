# Security Specification — PrintPress Soluções (Firestore)

## 1. Data Invariants
1. **Verified User Ownership**: Every document under `/users/{userId}` and its subcollections belongs exclusively to `userId` (`request.auth.uid == userId`) with a verified email (`request.auth.token.email_verified == true`).
2. **PII Isolation (Split Collection)**: User `email` and full `name` are isolated in `/users/{userId}/private/profile`, never readable by other users and never listed.
3. **Master Gate Parent Integrity**: Subcollection reads/creates/updates/deletes verify parent `/users/{userId}` exists and matches `request.auth.uid` (and `list` rules enforce `existing().ownerId == request.auth.uid` without `get()`/`exists()` calls).
4. **Immutable Ownership & Temporal Integrity**: `uid`/`ownerId`, numeric `id`, and `createdAt` are immutable after creation; `createdAt` and `updatedAt` must equal `request.time`.
5. **Strict Key Allowlists & Size Bounds**: Every `create` checks `keys().hasAll(...)` + `keys().hasOnly(...)`; every `update` checks `diff(existing()).affectedKeys().hasOnly(...)`; every string and array has bounded `.size()`.
6. **Terminal State Locking**: Once an `EmpenhoItem` reaches `status == 'Pago'`, no further updates are permitted.

## 2. The "Dirty Dozen" Payloads (Expected: PERMISSION_DENIED)
1. **Unauthenticated Workspace Read**: `get(/users/userA)` with `auth = null`.
2. **Unverified Email Spoof**: `create(/users/userA)` with `auth = { uid: 'userA', token: { email_verified: false } }`.
3. **Cross-Tenant Card Create**: UserB (`uid = 'userB'`) attempts `create(/users/userA/kanban/101)` with `ownerId: 'userB'`.
4. **Identity Spoofing inside Payload**: UserA creates `/users/userA/missions/1` with `ownerId: 'userB'`.
5. **Shadow / Ghost Field Injection**: UserA creates `/users/userA` with extra field `isAdmin: true` or `role: 'superadmin'`.
6. **PII Cross-User Read**: UserB reads `/users/userA/private/profile`.
7. **ID Poisoning**: UserA creates `/users/userA/kanban/<1500-char-junk-id>` or invalid chars `bad/id$!`.
8. **Client-Forged Timestamp**: UserA creates `/users/userA/agenda/201` with `createdAt: Timestamp(2020-01-01)`.
9. **Immortal Field Mutation**: UserA updates `/users/userA/atas/301` attempting to mutate `ownerId` or `createdAt`.
10. **Value Poisoning on Update**: UserA updates `/users/userA/kanban/101` passing `title: 12345` (wrong type) or `title` > 240 chars.
11. **Terminal State Violation**: UserA updates `/users/userA/empenhos/401` after `status == 'Pago'` trying to revert `status` to `'Recebido'` or change `valor`.
12. **Unbounded Array / List Query Scraping**: UserA lists `/users/userB/empenhos` or writes `labels` with > 10 entries.
