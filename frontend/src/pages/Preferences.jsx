import { useState } from "react";
import { usePreferences } from "../context/usePreferences";
import { useData } from "../hooks/useData";
import { request } from "../services/api";

function Preferences({ user }) {
  const {
    preferences,
    exchangeRate,
    updatePreferences,
    refreshExchangeRate,
    t,
    tStatus,
    formatDateTime,
  } = usePreferences();

  const [draft, setDraft] = useState(null);
  const [saving, setSaving] = useState(false);
  const [saveMessage, setSaveMessage] = useState("");
  const [saveError, setSaveError] = useState("");

  const [rateRefreshing, setRateRefreshing] = useState(false);
  const [testMessage, setTestMessage] = useState("");
  const [testResult, setTestResult] = useState("");
  const [testError, setTestError] = useState("");

  const { data: cloudStatus, reload: reloadCloudStatus } = useData(
    "/cloud-notifications/status",
  );

  const currency = draft?.currency ?? preferences.currency;
  const language = draft?.language ?? preferences.language;
  const compactTables = draft?.compactTables ?? preferences.compactTables;

  async function handleSave(event) {
    event.preventDefault();
    setSaving(true);
    setSaveMessage("");
    setSaveError("");

    try {
      await updatePreferences({ currency, language, compactTables });
      setDraft(null);
      setSaveMessage(t("preferencesSaved"));
    } catch (err) {
      setSaveError(err.message);
    } finally {
      setSaving(false);
    }
  }

  async function handleRefreshRate() {
    setRateRefreshing(true);
    setSaveError("");
    try {
      await refreshExchangeRate();
    } catch (err) {
      setSaveError(err.message);
    } finally {
      setRateRefreshing(false);
    }
  }

  async function handleSendTest() {
    setTestResult("");
    setTestError("");

    try {
      const response = await request("/cloud-notifications/test", {
        method: "POST",
        body: JSON.stringify({
          email: user.email,
          ...(testMessage.trim() ? { message: testMessage.trim() } : {}),
        }),
      });
      const summary = response.results
        .map(
          (entry) =>
            `${entry.channel}: ${entry.sent ? "sent" : entry.skipped ? "skipped" : entry.reason}`,
        )
        .join(" | ");
      setTestResult(summary);
      reloadCloudStatus();
    } catch (err) {
      setTestError(err.message);
    }
  }

  return (
    <main className="page preferences-page">
      <h1>{t("preferences")}</h1>

      <div className="preferences-grid">
        <section className="panel-card">
          <h2>{t("profileSection")}</h2>
          <dl className="profile-list">
            <div>
              <dt>{t("fullName")}</dt>
              <dd>{user.fullName ?? "-"}</dd>
            </div>
            <div>
              <dt>{t("email")}</dt>
              <dd>{user.email}</dd>
            </div>
            <div>
              <dt>{t("phone")}</dt>
              <dd>{user.phone ?? "-"}</dd>
            </div>
            <div>
              <dt>{t("role")}</dt>
              <dd>
                <span className="role-badge">{tStatus(user.role)}</span>
              </dd>
            </div>
          </dl>
        </section>

        <section className="panel-card">
          <h2>{t("preferencesTitle")}</h2>
          <form className="preferences-form" onSubmit={handleSave}>
            <label>
              {t("preferredCurrency")}
              <select
                value={currency}
                onChange={(event) =>
                  setDraft((prev) => ({
                    ...(prev ?? preferences),
                    currency: event.target.value,
                  }))
                }
              >
                <option value="USD">{t("currencyUsd")}</option>
                <option value="ILS">{t("currencyIls")}</option>
              </select>
            </label>

            <label>
              {t("interfaceLanguage")}
              <select
                value={language}
                onChange={(event) =>
                  setDraft((prev) => ({
                    ...(prev ?? preferences),
                    language: event.target.value,
                  }))
                }
              >
                <option value="ar">{t("languageAr")}</option>
                <option value="en">{t("languageEn")}</option>
              </select>
            </label>

            <label className="checkbox-row">
              <input
                type="checkbox"
                checked={compactTables}
                onChange={(event) =>
                  setDraft((prev) => ({
                    ...(prev ?? preferences),
                    compactTables: event.target.checked,
                  }))
                }
              />
              <span>
                <strong>{t("compactTablesLabel")}</strong>
                <small className="field-hint">{t("compactTablesHint")}</small>
              </span>
            </label>

            {saveMessage && <p role="status">{saveMessage}</p>}
            {saveError && (
              <p className="error" role="alert">
                {saveError}
              </p>
            )}

            <button type="submit" className="primary" disabled={saving}>
              {saving ? t("saving") : t("savePreferences")}
            </button>
          </form>
        </section>
      </div>

      <section className="panel-card cloud-panel">
        <h2>{t("cloudIntegrationsTitle")}</h2>
        <div className="cloud-grid">
          <div className="cloud-box">
            <h3>{t("exchangeRateLabel")}</h3>
            <p className="rate-highlight">
              1 USD = {Number(exchangeRate.rate).toFixed(4)} ILS
            </p>
            <p className="field-hint">
              {t("rateSource")}: {exchangeRate.source} (
              {exchangeRate.isFallback ? t("fallbackNotice") : t("liveNotice")})
            </p>
            {exchangeRate.updatedAt && (
              <p className="field-hint">
                {t("rateUpdated")}: {formatDateTime(exchangeRate.updatedAt)}
              </p>
            )}
            <button
              type="button"
              disabled={rateRefreshing}
              onClick={handleRefreshRate}
            >
              {t("refreshRate")}
            </button>
          </div>

          <div className="cloud-box">
            <h3>{t("outboundNotificationsLabel")}</h3>
            <ul className="channel-list">
              <li>
                <span>{t("telegramChannel")}</span>
                <strong>
                  {cloudStatus?.telegramConfigured
                    ? t("configured")
                    : t("notConfigured")}
                </strong>
              </li>
              <li>
                <span>{t("resendChannel")}</span>
                <strong>
                  {cloudStatus?.resendConfigured
                    ? t("configured")
                    : t("notConfigured")}
                </strong>
              </li>
            </ul>
            {user.role !== "customer" && (
              <div className="test-notification-box">
                <p className="field-hint">{t("testNotificationHint")}</p>
                <div className="filters">
                  <input
                    type="text"
                    maxLength="300"
                    placeholder={t("testNotificationPlaceholder")}
                    value={testMessage}
                    onChange={(event) => setTestMessage(event.target.value)}
                  />
                  <button type="button" onClick={handleSendTest}>
                    {t("sendTestNotification")}
                  </button>
                </div>
                {testResult && <p role="status">{testResult}</p>}
                {testError && (
                  <p className="error" role="alert">
                    {testError}
                  </p>
                )}
              </div>
            )}
          </div>
        </div>
      </section>
    </main>
  );
}

export default Preferences;
