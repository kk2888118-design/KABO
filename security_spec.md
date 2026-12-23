# RO. KABO Security Specification (Phase 0 TDD)

## 1. Data Invariants
1. **Default Deny**: No document is readable or writable unless explicitly matched.
2. **Verified Authenticated Access**: Every write requires `request.auth != null && request.auth.token.email_verified == true`.
3. **Owner Scoping**: Standard records (`plantReadings`, `plantHandovers`, `plantMaintenance`, `plantInventory`, `plantAlerts`, `plantDepartments`, `plantDepartmentMedia`, `plantMeta`) require `ownerId == request.auth.uid` on create and keep `ownerId` immutable on update. List queries enforce `resource.data.ownerId == request.auth.uid || isAdmin()`.
4. **Admin Bootstrap**: `isAdmin()` checks `exists(/databases/$(database)/documents/admins/$(request.auth.uid))` OR verified bootstrapped admin email (`kk2888118@gmail.com` with `email_verified == true`).
5. **Path Hardening**: All document IDs match `^[a-zA-Z0-9_\-]+$` with length `<= 128`.
6. **Temporal Integrity**: `createdAt` / `updatedAt` timestamps must equal `request.time`.
7. **Terminal State Locking**: Once a shift handover reaches `status == 'accepted'`, non-admin users cannot modify it.

## 2. Dirty Dozen Malicious Payloads
1. Unauthenticated create on `/plantReadings/r1` -> `PERMISSION_DENIED`.
2. Unverified email write on `/plantReadings/r1` -> `PERMISSION_DENIED`.
3. Spoofed `ownerId` (different from `request.auth.uid`) on create -> `PERMISSION_DENIED`.
4. Shadow field injection (`isAdmin: true`) on `/plantReadings/r1` -> `PERMISSION_DENIED`.
5. Oversized ID (`'a'.repeat(200)`) on `/plantReadings/{id}` -> `PERMISSION_DENIED`.
6. Forged `createdAt` timestamp (client clock != `request.time`) -> `PERMISSION_DENIED`.
7. Invalid status enum (`status: 'hacked'`) on `/plantReadings/r1` -> `PERMISSION_DENIED`.
8. Non-owner reading another user's `/admins/{uid}` document -> `PERMISSION_DENIED`.
9. Non-admin updating an already `accepted` shift handover -> `PERMISSION_DENIED`.
10. Invalid image blob exceeding 260000 chars on `/plantDepartmentMedia/swro` -> `PERMISSION_DENIED`.
11. Negative `intervalDays` (`-5`) on `/plantMaintenance/m1` -> `PERMISSION_DENIED`.
12. Ghost field update modifying `ownerId` on `/plantInventory/i1` -> `PERMISSION_DENIED`.
