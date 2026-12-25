export function formatMoney(amount, currency) {
  return `${Number(amount).toFixed(2)} ${currency ?? ""}`;
}

export function formatDate(date) {
  return new Date(date).toLocaleDateString("en-GB");
}

export function formatStatus(status) {
  return status.replace("_", " ");
}
