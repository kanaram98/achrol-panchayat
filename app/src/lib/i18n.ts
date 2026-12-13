// Hindi first, English toggle. UI strings live in locales/*.json; content uses {hi, en} fields.
import i18n from 'i18next';
import { initReactI18next, useTranslation } from 'react-i18next';
import hi from '../locales/hi.json';
import en from '../locales/en.json';
import type { I18n } from '../types';

export type Lang = 'hi' | 'en';
const KEY = 'achrol.lang';
const saved = (typeof localStorage !== 'undefined' && localStorage.getItem(KEY)) as Lang | null;

void i18n.use(initReactI18next).init({
  resources: { hi: { translation: hi }, en: { translation: en } },
  lng: saved === 'en' ? 'en' : 'hi',
  fallbackLng: 'hi',
  interpolation: { escapeValue: false },
  returnNull: false,
});

function applyLang(lang: Lang) {
  document.documentElement.lang = lang;
}
applyLang(i18n.language as Lang);

export function setLang(lang: Lang) {
  localStorage.setItem(KEY, lang);
  void i18n.changeLanguage(lang);
  applyLang(lang);
}

/** t() for UI strings, tr() for bilingual content, lang for formatting. */
export function useLang() {
  const { t, i18n: inst } = useTranslation();
  const lang = (inst.language === 'en' ? 'en' : 'hi') as Lang;
  const tr = (v: I18n | null | undefined): string => (v ? (lang === 'en' && v.en ? v.en : v.hi) : '');
  return { t, tr, lang };
}

export default i18n;
