import { useState } from "react";
import ConfirmDialog from "../components/ConfirmDialog";
import Pagination from "../components/Pagination";
import { usePreferences } from "../context/usePreferences";
import { useData } from "../hooks/useData";
import { request } from "../services/api";
import { allowedStatuses } from "../utils/orderStatuses";

function StatusUpdate({ user }) {
  const { t, tStatus, formatConvertedMoney } = usePreferences();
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
      <h1>{t("statusUpdate")}</h1>
      <div className="filters">
        <label>
          {t("currentStatus")}
          <select value={currentStatus} onChange={handleCurrentStatus}>
            {Object.keys(allowedStatuses).map((status) => (
              <option key={status} value={status}>
                {tStatus(status)}
              </option>
            ))}
          </select>
        </label>
        <label>
          {t("newStatus")}
          <select
            value={newStatus}
            onChange={(event) => setNewStatus(event.target.value)}
          >
            <option value="">{t("chooseStatus")}</option>
            {options.map((status) => (
              <option key={status} value={status}>
                {tStatus(status)}
              </option>
            ))}
          </select>
        </label>
        <label>
          {t("noteForCustomers")}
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
          {t("updateOrdersCount", { count: selected.length })}
        </button>
      </div>
      {message && <p role="status">{message}</p>}
      {(error || updateError) && (
        <p className="error" role="alert">
          {updateError || error}
        </p>
      )}
      {data && data.total === 0 && <p>{t("noOrdersWithStatus")}</p>}
      {data && data.total > 0 && (
        <>
          <div className="table-wrapper">
            <table>
              <thead>
                <tr>
                  <th>
                    <input
                      type="checkbox"
                      aria-label={t("selectAllOrders")}
                      checked={allSelected}
                      onChange={() =>
                        setSelected(
                          allSelected ? [] : orders.map((order) => order.id),
                        )
                      }
                    />
                  </th>
                  <th>{t("order")}</th>
                  <th>{t("customer")}</th>
                  <th>{t("shipment")}</th>
                  <th>{t("total")}</th>
                </tr>
              </thead>
              <tbody>
                {orders.map((order) => (
                  <tr key={order.id}>
                    <td>
                      <input
                        type="checkbox"
                        aria-label={`${t("order")} ${order.orderNumber}`}
                        checked={selected.includes(order.id)}
                        onChange={() => toggleOrder(order.id)}
                      />
                    </td>
                    <td>{order.orderNumber}</td>
                    <td>{order.customerName}</td>
                    <td>{order.shipmentNumber ?? "-"}</td>
                    <td>
                      {formatConvertedMoney(order.total, order.currency)}
                    </td>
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
          title={t("updateOrdersTitle")}
          message={t("updateOrdersConfirm", {
            count: selected.length,
            from: tStatus(currentStatus),
            to: tStatus(newStatus),
          })}
          onConfirm={handleConfirm}
          onCancel={() => setConfirming(false)}
        />
      )}
    </main>
  );
}

export default StatusUpdate;
