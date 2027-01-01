import { useEffect, useState } from "react";
import {
  BrowserRouter,
  Navigate,
  NavLink,
  Route,
  Routes,
} from "react-router-dom";
import { PreferencesProvider } from "./context/PreferencesContext";
import { usePreferences } from "./context/usePreferences";
import AuthPage from "./pages/AuthPage";
import Calculator from "./pages/Calculator";
import Dashboard from "./pages/Dashboard";
import InvoiceDetails from "./pages/InvoiceDetails";
import Invoices from "./pages/Invoices";
import Notifications from "./pages/Notifications";
import OrderDetails from "./pages/OrderDetails";
import Orders from "./pages/Orders";
import Preferences from "./pages/Preferences";
import Shipments from "./pages/Shipments";
import StatusUpdate from "./pages/StatusUpdate";
import { request } from "./services/api";
import "./App.css";

function AuthenticatedShell({ user, onLogout }) {
  const { preferences, exchangeRate, t } = usePreferences();
  const [menuOpen, setMenuOpen] = useState(false);

  const isCustomer = user.role === "customer";
  const closeMenu = () => setMenuOpen(false);

  return (
    <div
      className={`app-shell${preferences.compactTables ? " compact-tables" : ""}`}
    >
      <BrowserRouter>
        <nav className="navbar" aria-label="Main navigation">
          <div className="nav-header">
            <span className="nav-brand">{t("brand")}</span>
            <button
              type="button"
              className="nav-toggle"
              aria-expanded={menuOpen}
              aria-controls="primary-nav-links"
              onClick={() => setMenuOpen((open) => !open)}
            >
              {menuOpen ? t("close") : t("menu")}
            </button>
          </div>
          <div
            id="primary-nav-links"
            className={`nav-links${menuOpen ? " open" : ""}`}
          >
            <NavLink to="/dashboard" onClick={closeMenu}>
              {t("dashboard")}
            </NavLink>
            <NavLink to="/shipments" onClick={closeMenu}>
              {t("shipments")}
            </NavLink>
            <NavLink to="/orders" onClick={closeMenu}>
              {t("orders")}
            </NavLink>
            {!isCustomer && (
              <NavLink to="/status-update" onClick={closeMenu}>
                {t("statusUpdate")}
              </NavLink>
            )}
            <NavLink to="/invoices" onClick={closeMenu}>
              {t("invoices")}
            </NavLink>
            <NavLink to="/notifications" onClick={closeMenu}>
              {t("notifications")}
            </NavLink>
            <NavLink to="/preferences" onClick={closeMenu}>
              {t("preferences")}
            </NavLink>
            <span className="nav-chip">
              {preferences.currency} · 1$={Number(exchangeRate.rate).toFixed(2)}₪
            </span>
            <button
              type="button"
              className="nav-logout"
              onClick={() => {
                closeMenu();
                onLogout();
              }}
            >
              {t("logout")}
            </button>
          </div>
        </nav>
        <Routes>
          <Route path="/" element={<Navigate to="/dashboard" replace />} />
          <Route path="/dashboard" element={<Dashboard user={user} />} />
          <Route path="/shipments" element={<Shipments user={user} />} />
          <Route path="/orders" element={<Orders user={user} />} />
          <Route path="/orders/:id" element={<OrderDetails user={user} />} />
          {!isCustomer && (
            <>
              <Route
                path="/status-update"
                element={<StatusUpdate user={user} />}
              />
              <Route path="/calculator/:orderId" element={<Calculator />} />
            </>
          )}
          <Route path="/invoices" element={<Invoices />} />
          <Route path="/invoices/:id" element={<InvoiceDetails />} />
          <Route path="/notifications" element={<Notifications />} />
          <Route path="/preferences" element={<Preferences user={user} />} />
          <Route path="*" element={<Navigate to="/dashboard" replace />} />
        </Routes>
      </BrowserRouter>
    </div>
  );
}

function App() {
  const [user, setUser] = useState(null);
  const [checkingAuth, setCheckingAuth] = useState(() =>
    Boolean(localStorage.getItem("accessToken")),
  );
  const [authError, setAuthError] = useState("");

  useEffect(() => {
    const token = localStorage.getItem("accessToken");
    if (!token) {
      return;
    }

    const controller = new AbortController();

    request("/auth/me", { signal: controller.signal })
      .then((profile) => {
        setUser(profile);
        setAuthError("");
      })
      .catch((err) => {
        if (err.name === "AbortError") {
          return;
        }
        if (err.status === 401 || err.message === "Unauthorized") {
          localStorage.removeItem("accessToken");
          setUser(null);
        } else {
          setAuthError(err.message);
        }
      })
      .finally(() => {
        if (!controller.signal.aborted) {
          setCheckingAuth(false);
        }
      });

    return () => controller.abort();
  }, []);

  function handleAuthenticated(loggedInUser) {
    setAuthError("");
    setUser(loggedInUser);
  }

  function handleLogout() {
    localStorage.removeItem("accessToken");
    setUser(null);
  }

  return (
    <PreferencesProvider isAuthenticated={Boolean(user)}>
      {checkingAuth ? (
        <p className="page">Loading...</p>
      ) : authError ? (
        <main className="page">
          <p className="error" role="alert">
            {authError}
          </p>
        </main>
      ) : !user ? (
        <AuthPage onAuthenticated={handleAuthenticated} />
      ) : (
        <AuthenticatedShell user={user} onLogout={handleLogout} />
      )}
    </PreferencesProvider>
  );
}

export default App;
