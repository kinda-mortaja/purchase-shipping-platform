import { useState } from "react";
import ConfirmDialog from "../components/ConfirmDialog";
import Pagination from "../components/Pagination";
import { useData } from "../hooks/useData";
import { request } from "../services/api";
import { formatMoney, formatStatus } from "../utils/format";
import { allowedStatuses } from "../utils/orderStatuses";

function StatusUpdate({ user }) {
  const [currentStatus, setCurrentStatus] = useState("approved");
  const [newStatus, setNewStatus] = useState("");
  const [note, setNote] = useState("");
  const [page, setPage] = useState(1);
  const [selected, setSelected] = useState([]);
  const [confirming, setConfirming] = useState(false);
  const [message, setMessage] = useState("");
  const [updateError, setUpdateError] = useState("");
  const { data, error, reload } = useData(
    `/order-search?status=${currentStatus}&page=${page}`,
  );

  const options = allowedStatuses[currentStatus].filter(
    (status) => status !== "approved" || user.role === "admin",
  );
  const orders = data?.data ?? [];
  const allSelected =
    orders.length > 0 && orders.every((order) => selected.includes(order.id));

  function handleCurrentStatus(event) {
    setCurrentStatus(event.target.value);
    setNewStatus("");
    setSelected([]);
    setPage(1);
  }

  function handlePage(newPage) {
    setPage(newPage);
    setSelected([]);
  }

  function toggleOrder(id) {
    setSelected(
      selected.includes(id)
        ? selected.filter((orderId) => orderId !== id)
        : [...selected, id],
    );
  }

  async function handleConfirm() {
    setConfirming(false);
    setMessage("");
    setUpdateError("");

    try {
      const result = await request("/order-status/bulk", {
        method: "PATCH",
        body: JSON.stringify({ orderIds: selected, status: newStatus, note }),
      });
      setMessage(`${result.message} (${result.updated})`);
      setNote("");
      handlePage(1);
    } catch (err) {
      setUpdateError(err.message);
    }
    reload();
  }

  return (
    <main className="page">
      <h1>Status update</h1>
      <div className="filters">
        <label>
          Current status
          <select value={currentStatus} onChange={handleCurrentStatus}>
            {Object.keys(allowedStatuses).map((status) => (
              <option key={status} value={status}>
                {formatStatus(status)}
              </option>
            ))}
          </select>
        </label>
        <label>
          New status
          <select
            value={newStatus}
            onChange={(event) => setNewStatus(event.target.value)}
          >
            <option value="">Choose a status</option>
            {options.map((status) => (
              <option key={status} value={status}>
                {formatStatus(status)}
              </option>
            ))}
          </select>
        </label>
        <label>
          Note for the customers
          <input
            value={note}
            maxLength="300"
            onChange={(event) => setNote(event.target.value)}
          />
        </label>
        <button
          type="button"
          className="primary"
          disabled={selected.length === 0 || !newStatus}
          onClick={() => setConfirming(true)}
        >
          Update {selected.length} orders
        </button>
      </div>
      {message && <p role="status">{message}</p>}
      {(error || updateError) && (
        <p className="error" role="alert">
          {updateError || error}
        </p>
      )}
      {data && data.total === 0 && <p>No orders with this status.</p>}
      {data && data.total > 0 && (
        <>
          <div className="table-wrapper">
            <table>
              <thead>
                <tr>
                  <th>
                    <input
                      type="checkbox"
                      aria-label="Select all orders"
                      checked={allSelected}
                      onChange={() =>
                        setSelected(
                          allSelected ? [] : orders.map((order) => order.id),
                        )
                      }
                    />
                  </th>
                  <th>Order</th>
                  <th>Customer</th>
                  <th>Shipment</th>
                  <th>Total</th>
                </tr>
              </thead>
              <tbody>
                {orders.map((order) => (
                  <tr key={order.id}>
                    <td>
                      <input
                        type="checkbox"
                        aria-label={`Select order ${order.orderNumber}`}
                        checked={selected.includes(order.id)}
                        onChange={() => toggleOrder(order.id)}
                      />
                    </td>
                    <td>{order.orderNumber}</td>
                    <td>{order.customerName}</td>
                    <td>{order.shipmentNumber ?? "-"}</td>
                    <td>{formatMoney(order.total, order.currency)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <Pagination {...data} onChange={handlePage} />
        </>
      )}
      {confirming && (
        <ConfirmDialog
          title="Update orders"
          message={`Change ${selected.length} orders from ${formatStatus(currentStatus)} to ${formatStatus(newStatus)}?`}
          onConfirm={handleConfirm}
          onCancel={() => setConfirming(false)}
        />
      )}
    </main>
  );
}

export default StatusUpdate;
