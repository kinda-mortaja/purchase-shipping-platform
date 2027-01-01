export function convertAmount(
  amount,
  fromCurrency = "USD",
  toCurrency = "USD",
  usdToIlsRate = 3.65,
) {
  const numeric = Number(amount ?? 0);
  const from = (fromCurrency || "USD").toUpperCase();
  const to = (toCurrency || from).toUpperCase();

  if (from === to || !usdToIlsRate || usdToIlsRate <= 0) {
    return { amount: numeric, currency: from };
  }

  if (from === "USD" && to === "ILS") {
    return { amount: numeric * usdToIlsRate, currency: "ILS" };
  }

  if (from === "ILS" && to === "USD") {
    return { amount: numeric / usdToIlsRate, currency: "USD" };
  }

  return { amount: numeric, currency: from };
}

export function formatMoney(amount, currency) {
  return `${Number(amount ?? 0).toFixed(2)} ${currency ?? ""}`.trim();
}

export function formatDate(date, language = "en") {
  const locale = language === "ar" ? "ar-EG" : "en-GB";
  return new Date(date).toLocaleDateString(locale);
}

export function formatDateTime(date, language = "en") {
  const locale = language === "ar" ? "ar-EG" : "en-GB";
  return new Date(date).toLocaleString(locale);
}

export function formatStatus(status) {
  return String(status ?? "").replaceAll("_", " ");
}
