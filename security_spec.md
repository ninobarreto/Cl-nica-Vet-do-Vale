# Security Specification — Clínica Vet do Vale

## 1. Data Invariants
1. **PII Isolation**: `/appointments` and `/leads` contain tutor names and WhatsApp numbers; ONLY verified admins (`isAdmin()`) may `get`, `list`, `update`, or `delete` them. Public visitors can only `create` valid records with explicit `lgpdConsent == true`.
2. **Atomic Double-Booking Prevention**: Every appointment MUST reserve its 30-minute time slots in `/occupied_slots/{YYYY-MM-DD_HHMM}` in the same atomic batch (`existsAfter` verified in both directions). Because `allow update: if false` on `/occupied_slots` and `allow create` fails if a doc exists, overlapping bookings are rejected server-side.
3. **Zero-PII Public Calendar**: `/occupied_slots` stores ONLY `{ date, time, appointmentId, service, createdAt }` with zero personal information, and list queries are bounded (`request.query.limit <= 50`).
4. **Strict LGPD Consent**: Both `/appointments` and `/leads` enforce `lgpdConsent == true`, `lgpdConsentVersion`, and `lgpdPurpose` on create and keep them immutable on update.
5. **Temporal Integrity**: `createdAt == request.time` on create; `updatedAt == request.time` on update; `createdAt` immutable.
6. **Privilege Boundary**: `/admins/{uid}` is never writable from the client; `isAdmin()` requires `request.auth != null && request.auth.token.email_verified == true`.

## 2. The "Dirty Dozen" Payloads (All Must Return PERMISSION_DENIED)
1. **Public PII Read on `/appointments`**: Unauthenticated or non-admin `get`/`list` on `/appointments`.
2. **Public PII Read on `/leads`**: Unauthenticated or non-admin `get`/`list` on `/leads`.
3. **Unverified Admin Email Spoof**: User with admin email string but `email_verified: false` reading `/appointments`.
4. **Shadow Field Injection on `/appointments`**: Create payload containing extra ghost field `isAdmin: true` or `verified: true`.
5. **Shadow Field Injection on `/leads`**: Create payload containing extra field `discount: 100`.
6. **Missing LGPD Consent**: Creating appointment or lead with `lgpdConsent: false`.
7. **Invalid WhatsApp Format**: Creating appointment or lead with `whatsapp: "12345"` or `"<script>alert(1)</script>"`.
8. **Orphan Appointment (No Slot Lock)**: Creating `/appointments/{id}` without atomically creating `/occupied_slots/{slotIds[0]}`.
9. **Orphan Slot Lock (No Appointment)**: Creating `/occupied_slots/2026-12-20_0900` without atomically creating `/appointments/{appointmentId}`.
10. **Double-Booking Overwrite**: Attempting `update` on an already existing `/occupied_slots/2026-12-20_0900`.
11. **Timestamp Forgery**: Creating lead or appointment with a backdated client timestamp (`createdAt != request.time`).
12. **Self-Assigned Admin Escalation**: Authenticated non-admin attempting to create `/admins/{uid}` or update `/clinic_settings/durations`.
