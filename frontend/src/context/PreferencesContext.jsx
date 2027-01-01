import { useCallback, useEffect, useState } from "react";
import { request } from "../services/api";
import {
  convertAmount,
  formatDate as formatLocalizedDate,
  formatDateTime as formatLocalizedDateTime,
  formatMoney,
} from "../utils/format";
import { translate, translateStatus } from "../utils/i18n";
import { PreferencesContext } from "./usePreferences";

const DEFAULT_PREFERENCES = {
  currency: "USD",
  language: "en",
  compactTables: false,
};

export function PreferencesProvider({ children, isAuthenticated }) {
  const [preferences, setPreferences] = useState(DEFAULT_PREFERENCES);
  const [exchangeRate, setExchangeRate] = useState({
    base: "USD",
    target: "ILS",
    rate: 3.65,
    source: "default",
    isFallback: true,
    updatedAt: null,
  });

  useEffect(() => {
    if (!isAuthenticated) {
      return;
    }

    let cancelled = false;

    Promise.all([
      request("/preferences").catch(() => null),
      request("/exchange-rates?base=USD&target=ILS").catch(() => null),
    ]).then(([prefsData, rateData]) => {
      if (cancelled) {
        return;
      }

      if (prefsData) {
        setPreferences({
          currency: prefsData.currency ?? "USD",
          language: prefsData.language ?? "ar",
          compactTables: Boolean(prefsData.compactTables),
        });
      }

      if (rateData && typeof rateData.rate === "number") {
        setExchangeRate(rateData);
      }
    });

    return () => {
      cancelled = true;
    };
  }, [isAuthenticated]);

  useEffect(() => {
    const lang = preferences.language === "ar" ? "ar" : "en";
    document.documentElement.lang = lang;
    document.documentElement.dir = lang === "ar" ? "rtl" : "ltr";
  }, [preferences.language]);

  const updatePreferences = useCallback(async (updates) => {
    const saved = await request("/preferences", {
      method: "PATCH",
      body: JSON.stringify(updates),
    });

    setPreferences({
      currency: saved.currency,
      language: saved.language,
      compactTables: Boolean(saved.compactTables),
    });

    return saved;
  }, []);

  const refreshExchangeRate = useCallback(async () => {
    const rateData = await request("/exchange-rates?base=USD&target=ILS");
    setExchangeRate(rateData);
    return rateData;
  }, []);

  const t = useCallback(
    (key, vars) => translate(preferences.language, key, vars),
    [preferences.language],
  );

  const tStatus = useCallback(
    (status) => translateStatus(preferences.language, status),
    [preferences.language],
  );

  const formatConvertedMoney = useCallback(
    (amount, sourceCurrency = "USD") => {
      const converted = convertAmount(
        amount,
        sourceCurrency || "USD",
        preferences.currency,
        exchangeRate.rate,
      );
      return formatMoney(converted.amount, converted.currency);
    },
    [preferences.currency, exchangeRate.rate],
  );

  const formatDate = useCallback(
    (date) => formatLocalizedDate(date, preferences.language),
    [preferences.language],
  );

  const formatDateTime = useCallback(
    (date) => formatLocalizedDateTime(date, preferences.language),
    [preferences.language],
  );

  return (
    <PreferencesContext.Provider
      value={{
        preferences,
        exchangeRate,
        updatePreferences,
        refreshExchangeRate,
        t,
        tStatus,
        formatConvertedMoney,
        formatDate,
        formatDateTime,
      }}
    >
      {children}
    </PreferencesContext.Provider>
  );
}
