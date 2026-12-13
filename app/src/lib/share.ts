// Sharing (WhatsApp, Web Share), calendar reminders (.ics) and the device key.

export function whatsappShare(text: string, url = location.href) {
  window.open(`https://wa.me/?text=${encodeURIComponent(`${text}\n${url}`)}`, '_blank', 'noopener');
}

/** Native share sheet where available, else copy the link. Returns what happened. */
export async function shareOrCopy(title: string, url = location.href): Promise<'shared' | 'copied' | 'failed'> {
  try {
    if (navigator.share) {
      await navigator.share({ title, url });
      return 'shared';
    }
    await navigator.clipboard.writeText(url);
    return 'copied';
  } catch {
    return 'failed';
  }
}

const icsDate = (d: Date) => d.toISOString().replace(/[-:]/g, '').replace(/\.\d{3}/, '');
const icsText = (s: string) => s.replace(/\\/g, '\\\\').replace(/\n/g, '\\n').replace(/[,;]/g, (m) => `\\${m}`);

/** Downloads a calendar file so the phone's calendar can remind the villager. */
export function downloadReminder(opts: { id: string; title: string; start: Date; end?: Date | null; place?: string; url?: string }) {
  const end = opts.end ?? new Date(opts.start.getTime() + 2 * 3600_000);
  const body = [
    'BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//e-Panchayat Achrol//HI', 'BEGIN:VEVENT',
    `UID:${opts.id}@achrol-panchayat`, `DTSTAMP:${icsDate(new Date())}`,
    `DTSTART:${icsDate(opts.start)}`, `DTEND:${icsDate(end)}`,
    `SUMMARY:${icsText(opts.title)}`,
    opts.place ? `LOCATION:${icsText(opts.place)}` : '',
    opts.url ? `URL:${opts.url}` : '',
    'BEGIN:VALARM', 'TRIGGER:-PT2H', 'ACTION:DISPLAY', `DESCRIPTION:${icsText(opts.title)}`, 'END:VALARM',
    'END:VEVENT', 'END:VCALENDAR',
  ].filter(Boolean).join('\r\n');
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([body], { type: 'text/calendar' }));
  a.download = `${opts.id}.ics`;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}

export function downloadCsv(filename: string, rows: (string | number)[][]) {
  const csv = rows.map((r) => r.map((c) => `"${String(c).replace(/"/g, '""')}"`).join(',')).join('\r\n');
  const a = document.createElement('a');
  // BOM so Excel opens Hindi text correctly
  a.href = URL.createObjectURL(new Blob(['\uFEFF', csv], { type: 'text/csv;charset=utf-8' }));
  a.download = filename;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}

/** A random id kept on this phone; used for one-vote-per-device and (later) filing limits. */
export function deviceKey(): string {
  const KEY = 'achrol.device';
  let k = localStorage.getItem(KEY);
  if (!k) {
    const bytes = crypto.getRandomValues(new Uint8Array(16)); // works on plain http too, unlike randomUUID
    k = Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
    localStorage.setItem(KEY, k);
  }
  return k;
}
