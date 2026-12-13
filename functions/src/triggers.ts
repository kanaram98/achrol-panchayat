// Firestore triggers: push for notices, activity entries for content edits, old photo cleanup
// (docs/05-api.md#triggers--scheduled-jobs). They run with the writer's auth context, so a client
// cannot skip the log.
import type { DocumentData } from 'firebase-admin/firestore';
import { logger } from 'firebase-functions';
import { onDocumentWrittenWithAuthContext, type FirestoreAuthEvent, type Change, type DocumentSnapshot } from 'firebase-functions/v2/firestore';
import { bucket, db, isEmulator, REGION } from './lib/app.js';
import { logActivity, type Actor } from './lib/activity.js';
import { pushToTopics } from './lib/push.js';

type Event = FirestoreAuthEvent<Change<DocumentSnapshot> | undefined, Record<string, string>>;

/**
 * Who wrote it. Writes by our own functions (service account) are logged by the functions themselves.
 * The emulator passes a placeholder identity, so there the rules-enforced updatedBy/createdBy stamp is used.
 */
async function writer(e: Event): Promise<Actor | null> {
  let id: string | undefined = e.authId;
  if (isEmulator) {
    const d = e.data?.after.data();   // a delete carries no stamp: not logged locally
    id = (d?.updatedBy ?? d?.createdBy) as string | undefined;
  } else if (e.authType === 'service_account' || e.authType === 'system') {
    return null;
  }
  if (!id || id.includes('@') || id.includes('/')) return null;
  const m = (await db.doc(`members/${id}`).get()).data();
  if (!m) return null;
  return { uid: id, name: m.name as string, role: m.role as string };
}

const textOf = (d: DocumentData | undefined, id: string): string => {
  const pick = (v: unknown) => (v && typeof v === 'object' ? (v as { hi?: string }).hi : typeof v === 'string' ? v : undefined);
  return pick(d?.title) ?? pick(d?.name) ?? pick(d?.question) ?? pick(d?.caption) ?? id;
};

export const onNoticeWritten = onDocumentWrittenWithAuthContext({ document: 'notices/{id}', region: REGION }, async (e) => {
  const before = e.data?.before.data();
  const after = e.data?.after.data();
  const id = e.params.id;

  // Push once, when a notice is first published with "send notification" on.
  if (after?.status === 'published' && after.notify && before?.status !== 'published') {
    const wards = (after.wards as number[]) ?? [];
    await pushToTopics(wards.length ? wards.map((w) => `ward-${w}`) : ['all'], {
      title: textOf(after, id),
      body: String((after.body as { hi?: string })?.hi ?? '').replace(/\*\*/g, '').slice(0, 140),
      link: after.category === 'box' ? '/complaint' : `/notices/${id}`,
      urgent: after.category === 'urgent',
    });
  }

  const actor = await writer(e);
  if (!actor || after?.category === 'box' || before?.category === 'box') return;
  const action = !before ? 'notice.create' : !after ? 'notice.delete' : 'notice.update';
  const verb = !before ? 'नई सूचना बनाई' : !after ? 'सूचना हटाई' : after.status === 'published' && before.status !== 'published' ? 'सूचना प्रकाशित की' : 'सूचना बदली';
  const wards = ((after ?? before)?.wards as number[]) ?? [];
  await logActivity(actor, action, { type: 'notice', id },
    `${verb} — "${textOf(after ?? before, id)}"${wards.length ? ` · वार्ड ${wards.join(', ')}` : ''}`);
});

const CONTENT: Record<string, string> = {
  schemes: 'योजना', contacts: 'संपर्क', team: 'टीम कार्ड', works: 'विकास कार्य', gallery: 'गैलरी फोटो',
  polls: 'मतदान', services: 'कार्यालय सेवा', links: 'पोर्टल लिंक', budgets: 'बजट', wards: 'वार्ड',
};

/** Fields whose change is worth naming in the log ("पता, मिलने का समय"). */
const FIELD_HI: Record<string, string> = {
  photoPath: 'फोटो', address: 'पता', showAddress: 'पता दिखाना', showPhone: 'नंबर दिखाना', hours: 'मिलने का समय',
  message: 'संदेश', progress: 'प्रगति', status: 'स्थिति', title: 'नाम', name: 'नाम', amount: 'लागत', outcome: 'फैसला',
  areas: 'मोहल्ले', records: 'रिकॉर्ड के आंकड़े', facilities: 'सुविधाएं',
};

function changed(before: DocumentData, after: DocumentData): string {
  const keys = Object.keys({ ...before, ...after }).filter((k) => !['updatedAt', 'updatedBy'].includes(k)
    && JSON.stringify(before[k]) !== JSON.stringify(after[k]));
  if (before.progress !== after.progress && typeof after.progress === 'number') return `प्रगति ${before.progress ?? 0}% → ${after.progress}%`;
  return keys.map((k) => FIELD_HI[k]).filter(Boolean).slice(0, 4).join(', ');
}

function contentTrigger(col: string) {
  return onDocumentWrittenWithAuthContext({ document: `${col}/{id}`, region: REGION }, async (e) => {
    const before = e.data?.before.data();
    const after = e.data?.after.data();
    const id = e.params.id;

    // A team card points at one photo; when it changes (or the card goes), remove the old file.
    if (col === 'team') {
      const old = before?.photoPath as string | undefined;
      if (old && old !== after?.photoPath) await bucket().file(old).delete().catch((err) => logger.warn(`delete ${old}`, err));
    }

    // A save that changed nothing (or only the stamp) is not worth a log line.
    if (before && after && Object.keys({ ...before, ...after }).every((k) => ['updatedAt', 'updatedBy'].includes(k)
      || JSON.stringify(before[k]) === JSON.stringify(after[k]))) return;
    const actor = await writer(e);
    if (!actor) return;
    const own = col === 'team' && (after ?? before)?.memberUid === actor.uid;
    const action = !before ? 'content.create' : !after ? 'content.delete' : 'content.update';
    const what = own ? 'अपनी टीम प्रोफ़ाइल' : `${CONTENT[col]} "${textOf(after ?? before, id)}"`;
    // Hindi verb agrees with the noun: प्रोफ़ाइल, फोटो, सेवा are feminine.
    const fem = own || ['gallery', 'services'].includes(col);
    const verb = !before ? (fem ? 'जोड़ी' : 'जोड़ा') : !after ? (fem ? 'हटाई' : 'हटाया') : (fem ? 'बदली' : 'बदला');
    const detail = before && after ? changed(before, after) : '';
    await logActivity(actor, action, { type: col, id }, `${what} ${verb}${detail ? ` — ${detail}` : ''}`);
  });
}

export const onSchemesWritten = contentTrigger('schemes');
export const onContactsWritten = contentTrigger('contacts');
export const onTeamWritten = contentTrigger('team');
export const onWorksWritten = contentTrigger('works');
export const onGalleryWritten = contentTrigger('gallery');
export const onPollsWritten = contentTrigger('polls');
export const onServicesWritten = contentTrigger('services');
export const onLinksWritten = contentTrigger('links');
export const onBudgetsWritten = contentTrigger('budgets');
export const onWardsWritten = contentTrigger('wards');
