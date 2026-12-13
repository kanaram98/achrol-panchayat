// Secrets and settings (docs/08-deployment-operations.md#first-time-setup).
// Locally the emulator reads secrets from functions/.secret.local and settings from functions/.env.local.
import { defineSecret, defineString } from 'firebase-functions/params';

/** HMAC key for phone numbers: the one-per-number check works without storing numbers in plain text. */
export const PHONE_HMAC_KEY = defineSecret('PHONE_HMAC_KEY');
/** Pepper for stored OTP hashes. */
export const OTP_PEPPER = defineSecret('OTP_PEPPER');
/** Signs the 30-minute filing ticket a villager gets after the WhatsApp code. */
export const TICKET_KEY = defineSecret('TICKET_KEY');
/** Meta WhatsApp Cloud API token (only used when OTP_SENDER=whatsapp). */
export const WHATSAPP_TOKEN = defineSecret('WHATSAPP_TOKEN');
/** Fixed 6-digit code for the test project (only used when OTP_SENDER=fixed). */
export const FIXED_OTP_CODE = defineSecret('FIXED_OTP_CODE');

/**
 * How codes are delivered:
 *  - log:      emulator only; the code is printed in the Functions log
 *  - fixed:    test project; no message is sent, every number uses FIXED_OTP_CODE
 *  - whatsapp: real WhatsApp authentication template (production)
 */
export const OTP_SENDER = defineString('OTP_SENDER', { default: 'log' });
export const WHATSAPP_PHONE_NUMBER_ID = defineString('WHATSAPP_PHONE_NUMBER_ID', { default: '' });
export const WHATSAPP_API_VERSION = defineString('WHATSAPP_API_VERSION', { default: 'v23.0' });
export const WHATSAPP_TEMPLATE = defineString('WHATSAPP_TEMPLATE', { default: 'achrol_otp' });

export const otpSecrets = [PHONE_HMAC_KEY, OTP_PEPPER, TICKET_KEY, WHATSAPP_TOKEN, FIXED_OTP_CODE];
export const fileSecrets = [PHONE_HMAC_KEY, TICKET_KEY];
