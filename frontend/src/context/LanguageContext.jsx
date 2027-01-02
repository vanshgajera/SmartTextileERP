import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';
import en from '../i18n/en';
import hi from '../i18n/hi';
import gu from '../i18n/gu';

const DICTS = { en, hi, gu };

export const LANGUAGES = [
  { code: 'en', label: 'English', short: 'EN', native: 'English' },
  { code: 'hi', label: 'Hindi', short: 'हिंदी', native: 'हिंदी' },
  { code: 'gu', label: 'Gujarati', short: 'ગુજ', native: 'ગુજરાતી' },
];

const LanguageContext = createContext(null);

function lookup(dict, path) {
  return path.split('.').reduce((acc, key) => (acc && key in acc ? acc[key] : undefined), dict);
}

export function LanguageProvider({ children }) {
  const [lang, setLangState] = useState(() => localStorage.getItem('erp_lang') || 'en');

  useEffect(() => {
    localStorage.setItem('erp_lang', lang);
    document.documentElement.setAttribute('lang', lang);
  }, [lang]);

  const setLang = useCallback((code) => {
    if (DICTS[code]) setLangState(code);
  }, []);

  const t = useCallback(
    (path, fallback) => {
      const value = lookup(DICTS[lang], path);
      if (typeof value === 'string') return value;
      const enValue = lookup(DICTS.en, path);
      return typeof enValue === 'string' ? enValue : fallback || path;
    },
    [lang]
  );

  return (
    <LanguageContext.Provider value={{ lang, setLang, t, languages: LANGUAGES }}>
      {children}
    </LanguageContext.Provider>
  );
}

export const useLang = () => useContext(LanguageContext);
