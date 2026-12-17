# Let Get Home — Sequence Flows

Back to [ARCHITECTURE.md](../../ARCHITECTURE.md).

---

## 1. Owner Signup & Approval

```mermaid
sequenceDiagram
    actor Owner
    participant Auth as Auth/Owners
    participant Files as Files
    actor Admin
    participant Notif as Notifications

    Owner->>Auth: OTP Login (role=OWNER)
    Auth-->>Owner: Session + owner_profile (PENDING)
    Owner->>Files: Upload KYC/business docs (signed URL)
    Admin->>Auth: Review owner & docs -> Approve
    Auth->>Auth: Set owner_profile = APPROVED + AuditLog
    Auth-->>Notif: Emit OwnerApproved
    Notif-->>Owner: Approval email
```

---

## 2. Property Approval & Separate Verification

Property approval sets `status = ACTIVE` **only**. Setting `verified = true` is a separate admin action taken only after the property's documents are `VERIFIED`.

```mermaid
sequenceDiagram
    actor Owner
    participant Prop as Properties
    participant Files as Files
    actor Admin
    participant Notif as Notifications

    Owner->>Prop: Create property (DRAFT) + rooms + rate plans
    Owner->>Files: Upload photos & verification docs
    Owner->>Prop: Submit for review (PENDING_REVIEW)
    Admin->>Prop: Approve listing -> status = ACTIVE (verified remains false)
    Prop-->>Notif: Emit PropertyApproved
    Admin->>Files: Verify property documents -> status = VERIFIED
    Admin->>Prop: Mark property verified -> verified = true + AuditLog
```

---

## 3. Hourly Booking with Payment

```mermaid
sequenceDiagram
    actor Guest
    participant Book as Bookings
    participant PG as PostgreSQL (GiST)
    participant Queue as JobQueue (jobs table)
    participant Pay as Payments
    participant Ledger as Ledger

    Guest->>Book: POST /bookings (Idempotency-Key, HOURLY, start_at, slot=3h)
    Book->>PG: BEGIN TX: UPDATE bookings SET status=CANCELLED WHERE room_id & HELD & hold_expires_at <= now()
    Book->>PG: INSERT bookings (status=HELD, stay_range=[start, end+buffer)) -> COMMIT
    PG-->>Book: OK (or 23P01 exclusion -> 409 Conflict)
    Book->>Queue: Enqueue hold-expiry job (run_at = hold_expires_at)
    Book->>Pay: Create payment order (Mock / Razorpay test)
    Pay-->>Guest: Return order_id
    Guest->>Pay: Complete payment -> Webhook / verify
    Pay->>Book: Confirm payment (idempotent)
    Book->>PG: UPDATE status = CONFIRMED
    Book-->>Ledger: Emit BookingConfirmed -> append BOOKING_CREDIT & COMMISSION_DEBIT
```

---

## 4. Daily Booking with Payment

```mermaid
sequenceDiagram
    actor Guest
    participant Book as Bookings
    participant AdminCfg as Admin Settings
    participant PG as PostgreSQL (GiST)
    participant Pay as Payments
    participant Ledger as Ledger

    Guest->>Book: POST /bookings (Idempotency-Key, DAILY, check_in_date, nights)
    Book->>AdminCfg: Read daily_checkin_time, daily_checkout_time, buffer, GST
    Book->>Book: Compute [check_in 12:00, check_out 11:00) + buffer_end_at
    Book->>PG: BEGIN TX: expire stale HELD on room_id -> INSERT bookings (status=HELD, stay_range) -> COMMIT
    Book->>Pay: Create payment order
    Guest->>Pay: Pay via Razorpay test / MockPaymentProvider
    Pay->>Book: Payment captured -> status=CONFIRMED
    Book-->>Ledger: Emit BookingConfirmed -> append-only entries
```

---

## 5. Unpaid Hold Expiry

```mermaid
sequenceDiagram
    participant Queue as "@nestjs/schedule (1-min) + JobQueue"
    participant Book as Bookings
    participant PG as PostgreSQL

    Queue->>Book: Poll jobs / expired HELD bookings every minute
    Book->>PG: SELECT booking WHERE id = booking_id
    alt status == HELD and now() >= hold_expires_at
        Book->>PG: UPDATE status = CANCELLED (reason=HOLD_EXPIRED)
        Note over PG: GiST exclusion WHERE (status IN ('HELD','CONFIRMED')) releases slot
    else status == CONFIRMED or CANCELLED
        Book-->>Queue: No-op (idempotent)
    end
```

---

## 6. Cancellation with Refund

```mermaid
sequenceDiagram
    actor Guest
    participant Book as Bookings
    participant Pay as Payments
    participant Wallet as Wallet
    participant Ledger as Ledger

    Guest->>Book: POST /bookings/:id/cancel (Idempotency-Key)
    Book->>Book: Check cancellation policy window (hourly vs daily)
    Book->>Book: UPDATE status = CANCELLED
    Book-->>Pay: Emit BookingCancelled (refund_paise)
    Pay->>Pay: Trigger Mock / Razorpay refund (or credit wallet if applicable)
    Book-->>Wallet: Reverse cashback / restore wallet credit if policy allows
    Book-->>Ledger: Emit BookingCancelled -> INSERT CANCELLATION_REVERSAL
```

---

## 7. Payout Run

```mermaid
sequenceDiagram
    actor Admin
    participant PayOut as Payouts
    participant Ledger as Ledger
    participant PG as PostgreSQL
    participant Notif as Notifications

    Admin->>PayOut: POST /admin/payouts/run (owner_id or batch)
    PayOut->>Ledger: Sum settled unpaid ledger_entries for owner
    PayOut->>PG: INSERT payouts (PENDING -> PAID) + payout_items
    PayOut->>Ledger: INSERT PAYOUT_DEBIT (-total_paise, append-only)
    PayOut-->>Notif: Emit PayoutCompleted -> Email owner statement
```

---

## 8. Gift Card Purchase & Redeem

```mermaid
sequenceDiagram
    actor Buyer
    actor Recipient
    participant GC as GiftCards
    participant Pay as Payments
    participant Notif as Notifications
    participant Wallet as Wallet

    Buyer->>GC: POST /gift-cards (amount_paise, recipient_email)
    GC->>Pay: Create payment order
    Buyer->>Pay: Pay -> Webhook confirms
    Pay->>GC: Activate gift_card (status=ACTIVE, code generated)
    GC-->>Notif: Email gift card code to Recipient
    Recipient->>GC: POST /gift-cards/redeem (code)
    GC->>GC: Verify ACTIVE & not expired -> status=REDEEMED
    GC->>Wallet: INSERT wallet_ledger (GIFT_CARD_REDEEM +amount_paise)
```

---

## 9. Chatbot Answering a Stay Question

```mermaid
sequenceDiagram
    actor Guest
    participant Chat as Chatbot Module
    participant Provider as ChatProvider (Gemini / Mock)
    participant ReadTools as Read Tools (Search, Availability, FAQ)

    Guest->>Chat: POST /chatbot/message ("Hourly rooms in Kochi tonight?")
    Chat->>Provider: Send sanitized prompt + read-only tool schemas
    Provider-->>Chat: Tool call: search_stays(city="Kochi", type="HOURLY")
    Chat->>ReadTools: Execute read-only query
    ReadTools-->>Chat: Matching stays & policies
    Chat->>Provider: Return tool result
    Provider-->>Chat: Grounded response + stay cards (no booking/refund tools)
    Chat-->>Guest: Save chat_messages & reply
```

---

## 10. Callback Request (Form or Chatbot)

```mermaid
sequenceDiagram
    actor Guest
    participant CB as Callbacks Module
    participant Chat as Chatbot Module
    actor Admin

    alt Via Home / Footer Form
        Guest->>CB: POST /callbacks (name, phone, city, topic)
    else Via Chatbot (after guest confirms)
        Chat->>Guest: Ask confirmation to log callback with name & phone
        Guest->>Chat: Confirms
        Chat->>CB: Tool create_callback_request(name, phone, city, topic)
    end
    CB->>CB: INSERT callbacks (status=NEW)
    Admin->>CB: GET /admin/callbacks -> View & update status
```
