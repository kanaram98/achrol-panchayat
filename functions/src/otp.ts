// requestOtp / verifyOtp (docs/05-api.md#requestotp, docs/06-auth-otp-notifications.md).
import { randomInt } from 'node:crypto';
import { FieldValue, Timestamp } from 'firebase-admin/firestore';
import { logger } from 'firebase-functions';
import { onCall } from 'firebase-functions/v2/https';
import { auth, callableOptions, db, fail, isDeviceKey, isEmulator, istDay } from './lib/app.js';
import { hmac, normalisePhone, phoneKeyOf, sameString, signTicket } from './lib/crypto.js';
import { getLimits } from './lib/limits.js';
import type { Member } from './lib/guard.js';
import {
  FIXED_OTP_CODE, OTP_PEPPER, OTP_SENDER, otpSecrets, WHATSAPP_API_VERSION, WHATSAPP_PHONE_NUMBER_ID,
  WHATSAPP_TEMPLATE, WHATSAPP_TOKEN,
} from './lib/params.js';

type Purpose = 'complaint' | 'staff';
const PURPOSES: Purpose[] = ['complaint', 'staff'];

const codeHash = (code: string, pk: string) => hmac(OTP_PEPPER.value(), code + pk);

async function activeMemberByPhone(phone: string): Promise<{ id: string; m: Member } | null> {
  const snap = await db.collection('members').where('phone', '==', phone).limit(1).get();
  return snap.empty ? null : { id: snap.docs[0].id, m: snap.docs[0].data() as Member };
}

/** Sends the code. Returns the WhatsApp message id when one was sent. */
async function deliver(phone: string, code: string, lang: 'hi' | 'en'): Promise<string | null> {
  const mode = OTP_SENDER.value();
  if (mode === 'fixed') {
    // Test setups: no message; the emulator still prints it so scripted checks can read it.
    if (isEmulator) logger.info(`[otp] ${phone}: ${code} (fixed)`);
    return null;
  }
  if (mode === 'log') {
    if (!isEmulator) {
      logger.error('OTP_SENDER=log only works in the emulator; set fixed or whatsapp for this project');
      fail('unavailable', 'whatsapp-failed');
    }
    logger.info(`[otp] ${phone}: ${code}`);
    return null;
  }
  const res = await fetch(
    `https://graph.facebook.com/${WHATSAPP_API_VERSION.value()}/${WHATSAPP_PHONE_NUMBER_ID.value()}/messages`,
    {
      method: 'POST',
      headers: { Authorization: `Bearer ${WHATSAPP_TOKEN.value()}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        messaging_product: 'whatsapp',
        to: phone.replace('+', ''),
        type: 'template',
        template: {
          name: WHATSAPP_TEMPLATE.value(),
          language: { code: lang },
          components: [
            { type: 'body', parameters: [{ type: 'text', text: code }] },
            { type: 'button', sub_type: 'url', index: '0', parameters: [{ type: 'text', text: code }] },
          ],
        },
      }),
      signal: AbortSignal.timeout(10_000),
    },
  ).catch((e) => {
    logger.error('WhatsApp request failed', e);
    return null;
  });
  if (!res?.ok) {
    logger.error('WhatsApp send failed', res ? { status: res.status, body: await res.text() } : {});
    fail('unavailable', 'whatsapp-failed');
  }
  const json = (await res.json()) as { messages?: { id: string }[] };
  return json.messages?.[0]?.id ?? null;
}

interface RequestInput { phone: string; purpose: Purpose; deviceKey: string; lang?: 'hi' | 'en' }

export const requestOtp = onCall<RequestInput>({ ...callableOptions, secrets: otpSecrets }, async (req) => {
  const { purpose, deviceKey } = req.data ?? ({} as RequestInput);
  const phone = normalisePhone(req.data?.phone);
  if (!phone || !PURPOSES.includes(purpose) || !isDeviceKey(deviceKey)) fail('invalid-argument', 'invalid-input');
  const pk = phoneKeyOf(phone);
  const limits = await getLimits();

  if (purpose === 'complaint') {
    const box = (await db.doc('settings/box').get()).data();
    if (!box?.isOpen || !box.sessionId) fail('failed-precondition', 'box-closed');
    // Checked before sending, so no code is wasted on a number that already filed this time.
    if ((await db.doc(`boxSessions/${box.sessionId}/filers/${pk}`).get()).exists) fail('already-exists', 'already-filed');
  } else {
    const member = await activeMemberByPhone(phone);
    if (!member) fail('permission-denied', 'not-a-member');
    if (!member.m.active) fail('permission-denied', 'member-inactive');
  }

  const day = istDay();
  const otpRef = db.doc(`otp/${pk}`);
  const devRef = db.doc(`otpDevices/${deviceKey}`);
  const capRef = db.doc(`counters/otp-${day}`);
  const mode = OTP_SENDER.value();
  const code = mode === 'fixed' ? FIXED_OTP_CODE.value() : String(randomInt(0, 1_000_000)).padStart(6, '0');
  if (!/^\d{6}$/.test(code)) {
    logger.error('FIXED_OTP_CODE must be 6 digits');
    fail('unavailable', 'whatsapp-failed');
  }

  // Limits and the new code in one transaction, so parallel requests can't slip past a limit.
  const wait = await db.runTransaction(async (tx) => {
    const [otp, dev, cap] = await Promise.all([tx.get(otpRef), tx.get(devRef), tx.get(capRef)]);
    const o = otp.data();
    const sameDay = o?.sendsDay === day;
    const lastSent = (o?.lastSentAt as Timestamp | undefined)?.toMillis() ?? 0;
    const waitSec = Math.ceil((lastSent + limits.otpResendAfterSec * 1000 - Date.now()) / 1000);
    if (waitSec > 0) return waitSec;
    if (sameDay && (o?.sendsToday ?? 0) >= limits.otpMaxSendsPerNumberPerDay) fail('resource-exhausted', 'daily-cap');
    const d = dev.data();
    const devSends = d?.day === day ? (d.sends as number) : 0;
    if (devSends >= limits.otpMaxSendsPerDevicePerDay) fail('resource-exhausted', 'too-many-attempts');
    if ((cap.get('count') ?? 0) >= limits.otpDailyCap) {
      logger.error(`App-wide OTP cap of ${limits.otpDailyCap} reached for ${day}`);
      fail('resource-exhausted', 'daily-cap');
    }
    tx.set(otpRef, {
      purpose,
      codeHash: codeHash(code, pk),
      expiresAt: Timestamp.fromMillis(Date.now() + limits.otpTtlSec * 1000),
      attempts: 0,
      sendsToday: sameDay ? (o?.sendsToday ?? 0) + 1 : 1,
      sendsDay: day,
      lastSentAt: FieldValue.serverTimestamp(),
      waMessageId: null,
      deliveryStatus: null,
    });
    tx.set(devRef, { day, sends: devSends + 1, expiresAt: Timestamp.fromMillis(Date.now() + 2 * 86400_000) });
    tx.set(capRef, { count: FieldValue.increment(1) }, { merge: true });
    return 0;
  });
  if (wait > 0) fail('resource-exhausted', 'resend-too-soon', `${wait}`, { seconds: wait });

  const waMessageId = await deliver(phone, code, req.data.lang === 'en' ? 'en' : 'hi');
  if (waMessageId) await otpRef.update({ waMessageId, deliveryStatus: 'sent' });
  return { sent: true, resendAfterSec: limits.otpResendAfterSec, expiresInSec: limits.otpTtlSec, testMode: mode !== 'whatsapp' };
});

interface VerifyInput { phone: string; code: string; purpose: Purpose }

export const verifyOtp = onCall<VerifyInput>({ ...callableOptions, secrets: otpSecrets }, async (req) => {
  const { code, purpose } = req.data ?? ({} as VerifyInput);
  const phone = normalisePhone(req.data?.phone);
  if (!phone || typeof code !== 'string' || !/^\d{6}$/.test(code) || !PURPOSES.includes(purpose)) {
    fail('invalid-argument', 'invalid-input');
  }
  const pk = phoneKeyOf(phone);
  const limits = await getLimits();
  const otpRef = db.doc(`otp/${pk}`);

  // The attempt counter must be saved even when the code is wrong, so the outcome is returned
  // from the transaction and the error thrown after it commits.
  const outcome = await db.runTransaction(async (tx) => {
    const snap = await tx.get(otpRef);
    const o = snap.data();
    if (!o || o.purpose !== purpose || (o.expiresAt as Timestamp).toMillis() < Date.now()) return 'otp-expired';
    if (o.attempts >= limits.otpMaxVerifyAttempts) return 'too-many-attempts';
    if (!sameString(codeHash(code, pk), o.codeHash)) {
      tx.update(otpRef, { attempts: FieldValue.increment(1) });
      return o.attempts + 1 >= limits.otpMaxVerifyAttempts ? 'too-many-attempts' : 'otp-invalid';
    }
    tx.delete(otpRef);
    return 'ok';
  });
  if (outcome === 'otp-expired') fail('deadline-exceeded', outcome);
  if (outcome === 'too-many-attempts') fail('resource-exhausted', outcome);
  if (outcome === 'otp-invalid') fail('invalid-argument', outcome);

  if (purpose === 'complaint') {
    const box = (await db.doc('settings/box').get()).data();
    if (!box?.isOpen || !box.sessionId) fail('failed-precondition', 'box-closed');
    if ((await db.doc(`boxSessions/${box.sessionId}/filers/${pk}`).get()).exists) fail('already-exists', 'already-filed');
    const ticket = signTicket({ pk, s: box.sessionId, exp: Date.now() + limits.ticketTtlMin * 60_000 });
    return { ticket, expiresInMin: limits.ticketTtlMin };
  }

  const member = await activeMemberByPhone(phone);
  if (!member) fail('permission-denied', 'not-a-member');
  if (!member.m.active) fail('permission-denied', 'member-inactive');
  await db.doc(`members/${member.id}`).update({ lastLoginAt: FieldValue.serverTimestamp() });
  // The member document id is the Auth uid (upsertMember creates both), so rules can find it.
  const customToken = await auth.createCustomToken(member.id);
  return { customToken };
});
