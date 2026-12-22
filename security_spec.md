# Security Specification — مدارس الأحد لأولاد الأمير (فصل سنة خامسة)

## 1. Data Invariants
1. All class data (student contact details, servant phone numbers, attendance, visitation, chat) is readable and writable **only** by email-verified Google users who are either the bootstrapped class coordinator (`ts199075@gmail.com`) or listed in `/members/{uid}`.
2. A non-approved signed-in user can only read and create their own `/join_requests/{uid}` (with `status: 'pending'`) or redeem an admin-created `/approved_emails/{email}` entry to create their own `/members/{uid}` with `role: 'servant'` (never `admin`).
3. Every single-document ID path variable must satisfy `isValidId` (or strict lowercase email format on `/approved_emails/{emailKey}`).
4. Every create and update operation is validated by its `isValid[Entity]` helper with strict `hasAll`/`hasOnly` on create and `affectedKeys().hasOnly(...)` on update.
5. `createdAt`, `createdBy`, `uid`, `senderUid`, and `studentId` are immutable once written. All timestamps must equal `request.time`.
6. Messages are append-only (no client updates); only the message sender or the admin can delete a message.
7. `attendance_records` IDs must bind `dateKey` (`YYYY-MM-DD`) and `studentId`, and `visitation_assignments/{studentId}` must match the document ID.

## 2. The "Dirty Dozen" Attack Payloads (All Must Return `PERMISSION_DENIED`)
1. Unauthenticated read of `/students` -> DENIED (`request.auth == null`).
2. Signed-in random verified user (not in `/members`) listing `/students` -> DENIED (`isApprovedServant()` false).
3. Signed-in user with `email_verified: false` spoofing admin email -> DENIED (`email_verified == true` check).
4. Random user creating `/members/{uid}` with `role: 'admin'` -> DENIED (self-role escalation blocked).
5. Random user creating `/join_requests/{otherUid}` -> DENIED (`requestId == request.auth.uid`).
6. Approved servant adding a shadow field `isSuper: true` on `/students/{id}` -> DENIED (`hasOnly` check).
7. Approved servant setting `createdBy` to another UID on `/students/{id}` -> DENIED (`createdBy == request.auth.uid`).
8. Approved servant passing forged client timestamp `createdAt: "2020-01-01"` on `/messages/{id}` -> DENIED (`createdAt == request.time`).
9. Approved servant injecting a 5,000-character message or invalid `topic: "hack"` -> DENIED (`text.size() <= 1000` and enum check).
10. Approved servant updating another servant's message text -> DENIED (`allow update: if false`).
11. Approved servant injecting invalid `dateKey: "not-a-date"` or invalid `meetingStatus: "maybe"` on `/attendance_records/{id}` -> DENIED.
12. Approved servant poisoning a document ID with 500 characters or special symbols (`../hack`) -> DENIED (`isValidId`).
