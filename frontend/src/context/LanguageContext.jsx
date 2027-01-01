import React, { createContext, useContext, useState, useCallback, useEffect } from 'react';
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

export const LanguageProvider = ({ children }) => {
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
      const keys = path.split('.');
      let cur = DICTS[lang];
      for (const k of keys) {
        if (cur && Object.prototype.hasOwnProperty.call(cur, k)) cur = cur[k];
        else {
          cur = undefined;
          break;
        }
      }
      if (typeof cur === 'string') return cur;
      // Fallback to English dictionary
      let enCur = DICTS.en;
      for (const k of keys) {
        if (enCur && Object.prototype.hasOwnProperty.call(enCur, k)) enCur = enCur[k];
        else return fallback || path;
      }
      return typeof enCur === 'string' ? enCur : fallback || path;
    },
    [lang]
  );

  return (
    <LanguageContext.Provider value={{ lang, setLang, t, languages: LANGUAGES }}>
      {children}
    </LanguageContext.Provider>
  );
};

export const useLang = () => useContext(LanguageContext);
