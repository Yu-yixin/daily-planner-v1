import { useEffect, useState } from "react";

import { DEFAULT_LANGUAGE, isLanguage, LANGUAGE_STORAGE_KEY, messages, type Language } from "@/i18n/messages";

export function useLanguage(): {
  language: Language;
  setLanguage: React.Dispatch<React.SetStateAction<Language>>;
  t: (typeof messages)[Language];
} {
  const [language, setLanguage] = useState<Language>(DEFAULT_LANGUAGE);

  useEffect(() => {
    const storedLanguage = window.localStorage.getItem(LANGUAGE_STORAGE_KEY);
    if (isLanguage(storedLanguage)) {
      setLanguage(storedLanguage);
      return;
    }

    window.localStorage.setItem(LANGUAGE_STORAGE_KEY, DEFAULT_LANGUAGE);
  }, []);

  useEffect(() => {
    window.localStorage.setItem(LANGUAGE_STORAGE_KEY, language);
    document.documentElement.lang = language === "zh" ? "zh-Hans" : "en";
    document.title = messages[language].pageTitle;
  }, [language]);

  return {
    language,
    setLanguage,
    t: messages[language],
  };
}
