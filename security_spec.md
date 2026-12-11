# Security Specification — ELW Warnow-West (Phase 0 TDD)

## 1. Data Invariants
1. **Verified Identity**: Every authenticated read/write requires `request.auth != null && request.auth.token.email_verified == true`.
2. **PII Isolation**: Personal user email and phone numbers live strictly in `/users/{userId}/private/contact` and are readable/writable only by the owner or an active `amtswehrfuehrer` (admin).
3. **No Self-Privilege Escalation**: A newly registering user creating `/users/{userId}` can only assign `role == 'einsatzkraft'` (unless bootstrapped admin email with `email_verified == true`) and can never update their own `role` or `status`.
4. **Brigade Isolation vs. Amt Collaboration**: Non-admin active members may only read/list records (`vehicles`, `incidents`, `tacticalMarkers`, `contacts`, `announcements`) where `resource.data.scope == 'amt'` OR `resource.data.brigadeId == user.brigadeId`. Private brigade data of another Ortsfeuerwehr is cryptographically denied.
5. **Terminal State Locking**: An `IncidentReport` with `status == 'abgeschlossen'` cannot be modified by regular `einsatzkraft` users; only `amtswehrfuehrer` (admin) or the owning `wehrfuehrer` can reopen or amend closed reports.
6. **Temporal & Ownership Immutability**: `createdAt` and `createdBy` must equal `request.time` and `request.auth.uid` on create, and must remain immutable on update (`updatedAt == request.time`).
7. **Strict Schema & Size Bounds**: Every document enforces exact `keys().hasAll(...) && keys().hasOnly(...)` on create, `affectedKeys().hasOnly(...)` on update, `isValidId()` on single-document path IDs, `.size()` checks on every string and array, and bounded numeric coordinates.

## 2. The "Dirty Dozen" Adversarial Payloads (All Expected: PERMISSION_DENIED)
1. **Unverified Admin Email Spoof**: `{ email: "u9820363784@gmail.com", email_verified: false }` attempting read on `/users/otherUid`.
2. **Self-Role Escalation on Create**: Regular user creating `/users/{ownUid}` with `{ role: "amtswehrfuehrer", status: "active" }`.
3. **Self-Role Escalation on Update**: Regular `einsatzkraft` updating `/users/{ownUid}` with `{ role: "wehrfuehrer" }`.
4. **Shadow Ghost Field Injection**: Creating a vehicle with `{ ..., isVerified: true, secretFlag: 1 }`.
5. **Cross-Brigade Private Incident Read**: Member of `papendorf` reading `/incidents/inc1` where `brigadeId == "kritzmow"` and `scope == "brigade"`.
6. **Private PII Snooping**: Member of `kritzmow` reading `/users/{otherUid}/private/contact`.
7. **Forged Creator Identity**: Creating an incident with `createdBy: "someoneElseUid"`.
8. **Client-Spoofed Timestamp**: Creating a tactical marker with `createdAt: Timestamp(2020-01-01)` instead of `request.time`.
9. **Closed Incident Tampering**: Regular `einsatzkraft` updating `summary` on an incident with `status == "abgeschlossen"`.
10. **ID Poisoning Attack**: Creating `/vehicles/<200-char-invalid-chars!@#>` violating `isValidId()`.
11. **Unbounded Array / Payload DoS**: Creating an incident with `involvedVehicles` containing 100 entries or a 10KB `title`.
12. **Blanket Unscoped List Scrape**: Non-admin issuing `collection('incidents')` without `where('scope', '==', 'amt')` or `where('brigadeId', '==', ownBrigade)`.
