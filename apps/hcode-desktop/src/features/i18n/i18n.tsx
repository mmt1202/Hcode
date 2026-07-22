import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import { en, type DictKey } from "./locales/en";
import { zh } from "./locales/zh";
import { zhTW } from "./locales/zh-TW";

export type Locale = "en-US" | "zh-CN" | "zh-TW";
export type LocalePreference = "system" | Locale;
export type Translator = (key: DictKey, variables?: Record<string, string | number>) => string;

const DICTIONARIES: Record<Locale, Record<DictKey, string>> = {
  "en-US": en,
  "zh-CN": zh,
  "zh-TW": zhTW,
};

let currentLocale: Locale = "zh-CN";

export function normalizeLocalePreference(value: unknown): LocalePreference {
  if (value === "system" || value === "en-US" || value === "zh-CN" || value === "zh-TW") return value;
  return value === "en" ? "en-US" : value === "zh" ? "zh-CN" : "system";
}

export function detectLocale(preference: LocalePreference, browserLanguage?: string): Locale {
  if (preference !== "system") return preference;
  const language = (browserLanguage ?? (typeof navigator === "undefined" ? "zh-cn" : navigator.language)).toLowerCase();
  if (language.startsWith("zh-tw") || language.startsWith("zh-hant") || language.startsWith("zh-hk") || language.startsWith("zh-mo")) return "zh-TW";
  if (language.startsWith("zh")) return "zh-CN";
  return "en-US";
}

export function translateForLocale(locale: Locale, key: DictKey, variables?: Record<string, string | number>): string {
  const template = DICTIONARIES[locale][key] ?? en[key] ?? key;
  if (!variables) return template;
  return template.replace(/\{(\w+)\}/g, (match, name: string) => variables[name] === undefined ? match : String(variables[name]));
}

export function t(key: DictKey, variables?: Record<string, string | number>): string {
  return translateForLocale(currentLocale, key, variables);
}

export function getLocale(): Locale {
  return currentLocale;
}

type I18nContextValue = {
  locale: Locale;
  preference: LocalePreference;
  setPreference: (preference: LocalePreference) => void;
  t: Translator;
};

const I18nContext = createContext<I18nContextValue | null>(null);

export function LocaleProvider({ children }: { children: ReactNode }) {
  const [preference, setPreferenceState] = useState<LocalePreference>("system");
  const [systemRevision, setSystemRevision] = useState(0);
  const locale = useMemo(() => detectLocale(preference), [preference, systemRevision]);
  currentLocale = locale;

  useEffect(() => {
    let cancelled = false;
    const settingsPromise = window.hcodeDesktop?.settingsRead?.();
    void settingsPromise?.then((settings) => {
      if (!cancelled) setPreferenceState(normalizeLocalePreference(settings.general.language));
    });
    const unsubscribe = window.hcodeDesktop?.onDesktopSettingsChanged?.((settings) => {
      setPreferenceState(normalizeLocalePreference(settings.general.language));
    }) ?? (() => undefined);
    return () => {
      cancelled = true;
      unsubscribe();
    };
  }, []);

  useEffect(() => {
    document.documentElement.lang = locale;
    document.documentElement.dir = "ltr";
  }, [locale]);

  useEffect(() => {
    if (preference !== "system") return;
    const listener = () => setSystemRevision((value) => value + 1);
    window.addEventListener("languagechange", listener);
    return () => window.removeEventListener("languagechange", listener);
  }, [preference]);

  const setPreference = useCallback((next: LocalePreference) => setPreferenceState(normalizeLocalePreference(next)), []);
  const translator = useCallback<Translator>((key, variables) => translateForLocale(locale, key, variables), [locale]);
  const value = useMemo(() => ({ locale, preference, setPreference, t: translator }), [locale, preference, setPreference, translator]);

  return <I18nContext.Provider value={value}>{children}</I18nContext.Provider>;
}

export function useI18n(): I18nContextValue {
  const context = useContext(I18nContext);
  if (!context) throw new Error("useI18n must be used within LocaleProvider");
  return context;
}

export function useT(): Translator {
  return useI18n().t;
}

export type { DictKey };
