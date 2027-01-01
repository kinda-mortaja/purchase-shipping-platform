import { useState } from "react";
import { usePreferences } from "../context/usePreferences";
import { request } from "../services/api";

function AuthPage({ onAuthenticated }) {
  const { t } = usePreferences();
  const [mode, setMode] = useState("login");
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [password, setPassword] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");

  const isRegister = mode === "register";

  async function handleSubmit(event) {
    event.preventDefault();
    setError("");
    setSubmitting(true);

    try {
      const endpoint = isRegister ? "/auth/register" : "/auth/login";
      const payload = isRegister
        ? {
            fullName: fullName.trim(),
            email: email.trim(),
            password,
            ...(phone.trim() ? { phone: phone.trim() } : {}),
          }
        : {
            email: email.trim(),
            password,
          };

      const result = await request(endpoint, {
        method: "POST",
        body: JSON.stringify(payload),
      });

      localStorage.setItem("accessToken", result.accessToken);
      onAuthenticated(result.user);
    } catch (err) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <main className="page auth-page">
      <section className="auth-card">
        <h1>{t("brand")}</h1>
        <h2>{isRegister ? t("authRegisterTitle") : t("authSignInTitle")}</h2>
        <form className="auth-form" onSubmit={handleSubmit}>
          {isRegister && (
            <>
              <label>
                {t("fullName")}
                <input
                  type="text"
                  required
                  maxLength="100"
                  value={fullName}
                  onChange={(event) => setFullName(event.target.value)}
                />
              </label>
              <label>
                {t("phone")}
                <input
                  type="tel"
                  maxLength="20"
                  value={phone}
                  onChange={(event) => setPhone(event.target.value)}
                />
              </label>
            </>
          )}
          <label>
            {t("email")}
            <input
              type="email"
              required
              maxLength="150"
              value={email}
              onChange={(event) => setEmail(event.target.value)}
            />
          </label>
          <label>
            {t("password")}
            <input
              type="password"
              required
              minLength="8"
              maxLength="72"
              value={password}
              onChange={(event) => setPassword(event.target.value)}
            />
          </label>
          {error && (
            <p className="error" role="alert">
              {error}
            </p>
          )}
          <button type="submit" className="primary" disabled={submitting}>
            {isRegister ? t("createAccount") : t("signIn")}
          </button>
        </form>
        <button
          type="button"
          className="link-button"
          onClick={() => {
            setError("");
            setMode(isRegister ? "login" : "register");
          }}
        >
          {isRegister ? t("switchToLogin") : t("switchToRegister")}
        </button>
      </section>
    </main>
  );
}

export default AuthPage;
