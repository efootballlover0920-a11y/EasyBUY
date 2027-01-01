# Security Specification & Payload-First TDD (`security_spec.md`)

## 1. Data Invariants
1. Only a verified admin (`email_verified == true` AND email == `efootballlover0920@gmail.com` OR listed in `/admins/{uid}`) may create, edit, or delete `/products`, `/productMedia`, `/storeSettings/main`, or `/admins`.
2. Shoppers can browse only active products (`isActive == true`) via `list` queries; admins may list all products.
3. `/productMedia` allows single-document `get` only (no bulk `list` scraping) and caps `dataUrl` to `250000` chars.
4. Customer PII (`/users/{uid}`, `/users/{uid}/addresses`, `/orders`) is strictly isolated to the owning `uid` or verified admin.
5. Self-registration in `/users/{uid}` forces `role == 'customer'` and prevents users from elevating their role or changing `uid` / `createdAt`.
6. Order creation forces `userId == request.auth.uid`, `status == 'pending'`, `paymentVerified == false`, bounded `items` (`1..30`), valid `01XXXXXXXXX` BD phone number, and server `request.time` timestamps.
7. Customers may only transition their own `pending` order to `cancelled`. Terminal states (`delivered`, `cancelled`) are locked against non-admin modifications.

## 2. The "Dirty Dozen" Attack Payloads
1. **Privilege Escalation on Profile Create**: `{ "uid": "u1", "displayName": "Eve", "email": "e@x.com", "role": "admin", ... }` → **DENIED**
2. **Shadow Field Injection on Product**: Valid product + `{ "secretFlag": true }` → **DENIED**
3. **Unverified Admin Email Spoof**: Token `{ "email": "efootballlover0920@gmail.com", "email_verified": false }` → **DENIED**
4. **Non-Admin Modifying bKash/Nagad Settings**: Update `/storeSettings/main` as customer → **DENIED**
5. **Cross-User Order Read (PII Leak)**: `get /orders/orderOfBob` as Alice → **DENIED**
6. **Blanket Order List Scraping**: `list /orders` without `where('userId', '==', auth.uid)` as Alice → **DENIED**
7. **Forged Pre-Confirmed Order**: Create order with `{ "status": "delivered", "paymentVerified": true }` → **DENIED**
8. **Order Ownership Spoof**: Create order with `{ "userId": "victimUid" }` → **DENIED**
9. **State Shortcutting / Terminal State Bypass**: Customer updates `delivered` order back to `pending` → **DENIED**
10. **ID Poisoning**: Create product at `/products/<200-char-junk>` → **DENIED**
11. **Media Payload Exhaustion**: Create `/productMedia/m1` with `dataUrl` > 250KB → **DENIED**
12. **Client Timestamp Forgery**: Create order with `createdAt: 2020-01-01T00:00:00Z` instead of `request.time` → **DENIED**

## 3. Manual Rule Verification Matrix
All 12 attack vectors are explicitly blocked in `DRAFT_firestore.rules` and verified via `@firebase/eslint-plugin-security-rules`.
