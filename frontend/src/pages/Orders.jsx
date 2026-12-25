import { useState } from "react";
import { Link } from "react-router-dom";
import OrderFilters from "../components/OrderFilters";
import Pagination from "../components/Pagination";
import { useData } from "../hooks/useData";
import { formatDate, formatMoney, formatStatus } from "../utils/format";

function Orders({ user }) {
  const [filters, setFilters] = useState({});
  const [page, setPage] = useState(1);

  const params = new URLSearchParams({ page });
  Object.entries(filters).forEach(([name, value]) => {
    if (value) {
      params.set(name, value);
    }
  });

  const { data, error } = useData(`/order-search?${params}`);

  function handleApply(newFilters) {
    setFilters(newFilters);
    setPage(1);
  }

  return (
    <main className="page">
      <h1>Orders</h1>
      <OrderFilters onApply={handleApply} />
      {error && (
        <p className="error" role="alert">
          {error}
        </p>
      )}
      {data && data.total === 0 && <p>No orders found.</p>}
      {data && data.total > 0 && (
        <>
          <div className="table-wrapper">
            <table>
              <thead>
                <tr>
                  <th>Order</th>
                  <th>Customer</th>
                  <th>Status</th>
                  <th>Shipment</th>
                  <th>Date</th>
                  <th>Total</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {data.data.map((order) => (
                  <tr key={order.id}>
                    <td>{order.orderNumber}</td>
                    <td>{order.customerName}</td>
                    <td>
                      <span className={`status ${order.status}`}>
                        {formatStatus(order.status)}
                      </span>
                    </td>
                    <td>{order.shipmentNumber ?? "-"}</td>
                    <td>{formatDate(order.createdAt)}</td>
                    <td>{formatMoney(order.total, order.currency)}</td>
                    <td className="links">
                      <Link to={`/orders/${order.id}/notes`}>Notes</Link>
                      {user.role !== "customer" && (
                        <Link to={`/calculator/${order.id}`}>Calculate</Link>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <Pagination {...data} onChange={setPage} />
        </>
      )}
    </main>
  );
}

export default Orders;
