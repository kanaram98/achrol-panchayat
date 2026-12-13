// The staff panel keeps its Hindi and English side by side in the code: L('हिंदी', 'English').
// Villager pages use the locale JSON files instead (they have far more readers and translators).
import { useCallback } from 'react';
import { useLang } from '../lib/i18n';

export type LFn = (hi: string, en: string) => string;

export function useL(): LFn {
  const { lang } = useLang();
  return useCallback((hi: string, en: string) => (lang === 'en' ? en : hi), [lang]);
}
