import {
  BrowserRouter,
  Navigate,
  NavLink,
  Route,
  Routes,
} from "react-router-dom";
import { useData } from "./hooks/useData";
import Calculator from "./pages/Calculator";
import InvoiceDetails from "./pages/InvoiceDetails";
import Invoices from "./pages/Invoices";
import ItemNotes from "./pages/ItemNotes";
import Notifications from "./pages/Notifications";
import Orders from "./pages/Orders";
import StatusUpdate from "./pages/StatusUpdate";
import "./App.css";

function App() {
  const { data: user, error } = useData("/auth/me");

  if (error) {
    return (
      <p className="page error" role="alert">
        {error === "Unauthorized" ? "Please log in first." : error}
      </p>
    );
  }

  if (!user) {
    return <p className="page">Loading...</p>;
  }

  const isCustomer = user.role === "customer";

  return (
    <BrowserRouter>
      <nav className="navbar">
        <NavLink to="/orders">Orders</NavLink>
        {!isCustomer && <NavLink to="/status-update">Status update</NavLink>}
        <NavLink to="/invoices">Invoices</NavLink>
        <NavLink to="/notifications">Notifications</NavLink>
      </nav>
      <Routes>
        <Route path="/orders" element={<Orders user={user} />} />
        <Route path="/orders/:orderId/notes" element={<ItemNotes />} />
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
        <Route path="/notifications" element={<Notifications user={user} />} />
        <Route path="*" element={<Navigate to="/orders" replace />} />
      </Routes>
    </BrowserRouter>
  );
}

export default App;
