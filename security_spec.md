# Security Specification — 시화공단 오늘의공장 (Sihwa B2B Field Platform)

## 1. Data Invariants
1. `users/{userId}`: Only the authenticated owner (`request.auth.uid == userId`) or verified admin can read or write their profile. Email/phone/fax PII never leaks via public reads. `uid` and `createdAt` are immutable.
2. `businesses/{businessId}`: Only verified signed-in users can create listings with `ownerId == request.auth.uid`. Public listing/get is allowed strictly for `resource.data.status == 'active'`; hidden drafts are restricted to the owner or admin.
3. `quotes/{quoteId}`: Strict owner-only access (`resource.data.ownerId == request.auth.uid || isAdmin()`). `items` must be a non-empty bounded list (`1 <= items.size() <= 20`). Once `status == 'accepted'`, non-admins cannot mutate the quote.
4. `certificates/{certId}`: Strict owner-only access (`resource.data.ownerId == request.auth.uid || isAdmin()`). `deliveryMethod` must be `'pdf'` or `'fax'`.
5. `ads/{adId}`: Active ads (`resource.data.status == 'active'`) are publicly readable; creation and mutation require `ownerId == request.auth.uid` (or admin).
6. `field_requests/{requestId}`: Open/matched field calls are publicly readable for Sihwa dispatchers; creation and mutation require `ownerId == request.auth.uid`. Once `status == 'matched'`, non-admins cannot revert or modify.
7. `dev_messages/{messageId}`: Senders can read/create their own messages (`ownerId == request.auth.uid`), and only admins can update `status` or `adminReply`.
8. `business_posts/{postId}`: Active portfolio/promotion posts (`resource.data.status == 'active'`) are publicly readable; creation verifies `exists()` and `ownerId == request.auth.uid` on parent `/businesses/{businessId}`; `businessId`, `ownerId`, and `createdAt` are immutable.
9. `scrap_price_snapshots/{dateKey}`: Published daily scrap price snapshots (`resource.data.status == 'published'`) are publicly readable; only verified admins can create, update, or delete records, with strict `dateKey` (`YYYY-MM-DD`) and bounded `items`/`sources` validation.

## 2. Dirty Dozen Adversarial Payloads
1. Unauthenticated create on `/businesses/test1` -> `PERMISSION_DENIED`
2. Spoofed `ownerId` (`ownerId != request.auth.uid`) on `/quotes/q1` -> `PERMISSION_DENIED`
3. Shadow ghost field (`isVerified: true`) injected on `/businesses/b1` -> `PERMISSION_DENIED`
4. Oversized document ID (`> 128` chars or invalid symbols) -> `PERMISSION_DENIED`
5. Blanket PII read on `/users/{otherUid}` -> `PERMISSION_DENIED`
6. Cross-user list query without `ownerId` filter on `/quotes` -> `PERMISSION_DENIED`
7. Client-forged `createdAt` timestamp (`!= request.time`) -> `PERMISSION_DENIED`
8. Unbounded `favorites` array (`> 30` items) on `/users/{uid}` -> `PERMISSION_DENIED`
9. Mutating `ownerId` during `/businesses/{id}` update -> `PERMISSION_DENIED`
10. Unverified email spoofing admin email (`email_verified == false`) -> `PERMISSION_DENIED`
11. Mutating terminal quote with `status == 'accepted'` as non-admin -> `PERMISSION_DENIED`
12. Non-admin updating `adminReply` on `/dev_messages/{id}` -> `PERMISSION_DENIED`
