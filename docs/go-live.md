# Let Get Home — Go-Live & Email Deliverability Guide

## 1. Pre-Launch Safety Checklist
Before deploying or switching `NODE_ENV=production`:
1. Ensure all demo switches are off:
   - `DEMO_ACCOUNTS=false`
   - `DEMO_MODE=false`
   - `DEMO_PAYMENTS=false`
   - `ADMIN_REQUIRE_OTP=true`
2. Clear any demo accounts and sample demo stays/bookings:
   ```bash
   pnpm demo:clear
   ```
3. Run the automated go-live verification check:
   ```bash
   pnpm go-live
   ```
   `pnpm go-live` fails if `DEMO_ACCOUNTS`, `DEMO_MODE`, or `DEMO_PAYMENTS` is `true`, if `ADMIN_REQUIRE_OTP=false`, if weak default secrets remain, or if any `isDemo` / `@demo.letgethome.test` rows remain in PostgreSQL.

---

## 2. Verified Sender Domain (SPF, DKIM & DMARC)
Using a verified custom domain (`no-reply@letgethome.com`) instead of a free mailbox prevents OTP and booking emails from landing in Spam:
1. **Configure your mail provider (`Resend` recommended or SMTP):**
   - Set `MAIL_FROM="Let Get Home <no-reply@letgethome.com>"` and `MAIL_REPLY_TO="support@letgethome.com"`.
   - In your Resend (or SMTP provider) dashboard, add your sending domain (`letgethome.com` or subdomain `mail.letgethome.com`).
2. **Add SPF TXT record** on the sending domain (example for Resend / SES; merge if an SPF record already exists so there is only **one** `v=spf1` record):
   ```text
   Name: @ (or mail)
   Type: TXT
   Value: v=spf1 include:amazonses.com ~all
   ```
3. **Add DKIM CNAME/TXT records:**
   - Copy the 2–3 DKIM `CNAME` (or `TXT`) records supplied by Resend / your SMTP provider verbatim into DNS and click **Verify DNS Records**.
4. **Add DMARC TXT record** on `_dmarc.<yourdomain>`:
   ```text
   Name: _dmarc
   Type: TXT
   Value: v=DMARC1; p=quarantine; rua=mailto:dmarc@letgethome.com; adkim=r; aspf=r
   ```
   Start with `p=none` while monitoring for 48 hours, then move to `p=quarantine` (or `p=reject`) once legitimate traffic aligns cleanly.
5. **Non-production safety guard:** When `NODE_ENV !== 'production'` and the mail provider is not `console`, outbound emails only send to `MAIL_DEV_ALLOWLIST` (defaulting to the SMTP sender email); all other recipients are logged and skipped.

---

## 3. Keeping Test Emails Out of Gmail Spam
During staging/QA with real mail enabled, prevent Gmail from filtering test OTPs into Spam:
1. Open Gmail in the allowlisted test inbox -> click the **Search options** slider icon in the top search bar.
2. In **From**, enter the sender email address (for example `no-reply@letgethome.com` or your `SMTP_USER`).
3. Click **Create filter**.
4. Check **Never send it to Spam** and **Always mark it as important**.
5. Check **Also apply filter to matching conversations** and click **Create filter**.
