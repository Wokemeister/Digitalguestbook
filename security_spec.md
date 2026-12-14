# Postscript Security Specification

## 1. Data Invariants
1. **Zero-Login Public Access**: Walls and guestbook entries with `visibility == 'public'` are readable by anyone without authentication, allowing frictionless social sharing on X and open guestbook participation.
2. **Wall Slug Immutability**: Once a wall is created at `/walls/{wallId}`, its `slug` must equal `{wallId}`, match lowercase slug regex `^[a-z0-9]+(?:-[a-z0-9]+)*$`, and cannot be updated or deleted by anonymous visitors (preventing slug hijacking or vandalism).
3. **Referential Parent Integrity**: A guestbook entry under `/walls/{wallId}/entries/{entryId}` cannot be created unless its parent `/walls/{wallId}` document exists (`exists(...)`) and `entry.wallId == wallId`.
4. **Strict Schema & No Shadow Fields**: Both `Wall` and `GuestEntry` enforce `hasAll` + `hasOnly` key checks, bounded string lengths, and enum checks on `theme`, `cardTone`, and `visibility`.
5. **Safe Image URLs**: `imageUrl` must be empty or match `^(/api/uploads/|/src/assets/images/|https://).*$`, blocking `javascript:` or oversized `data:` URIs in Firestore.
6. **Atomic Like-Only Updates**: Updates to entries are restricted strictly to `likesCount` via `affectedKeys().hasOnly(['likesCount'])`, constrained to a single `+1` or `-1` step per write, with all other fields (`message`, `authorName`, `createdAt`, etc.) immutable.
7. **Server-Side Temporal Integrity**: `createdAt` must equal `request.time` on creation and remain immutable thereafter.

## 2. Adversarial "Dirty Dozen" Payloads (Expected: PERMISSION_DENIED)
1. **Shadow Field Injection on Wall**: Creating `/walls/test-wall` with extra `{ "isOfficial": true }`.
2. **Slug Hijack / Overwrite**: Updating `/walls/postscript` `title` or `hostName` as any visitor.
3. **Invalid Wall Slug / ID Poisoning**: Creating `/walls/UPPER_CASE_INVALID!` or a 200-char wall ID.
4. **Orphaned Entry**: Creating `/walls/non-existent-wall/entries/e1` where parent wall does not exist.
5. **Mismatched `wallId` Field**: Creating `/walls/wall-a/entries/e1` with `wallId: "wall-b"`.
6. **Pre-inflated `likesCount`**: Creating an entry with `likesCount: 9999` instead of `0`.
7. **Oversized Message**: Creating an entry with a 1,000-character `message` (> 420 limit).
8. **XSS / Base64 Image Injection**: Creating an entry with `imageUrl: "javascript:alert(1)"` or `"data:image/png;base64,..."`.
9. **Message Tampering During Like Update**: Updating `likesCount` alongside `message` or `authorName`.
10. **Multi-Step Like Jump**: Updating `likesCount` from `5` to `500` in one write.
11. **Client Timestamp Spoofing**: Creating a wall or entry with a forged past/future `createdAt` timestamp instead of `request.time`.
12. **Arbitrary Delete**: Deleting `/walls/postscript` or `/walls/postscript/entries/e1`.
