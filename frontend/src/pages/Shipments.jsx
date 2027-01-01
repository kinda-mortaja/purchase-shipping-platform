import { useState } from "react";
import ConfirmDialog from "../components/ConfirmDialog";
import { usePreferences } from "../context/usePreferences";
import { useData } from "../hooks/useData";
import { request } from "../services/api";

const SHIPMENT_STATUSES = [
  "preparing",
  "shipped",
  "in_transit",
  "customs",
  "delivered",
  "delayed",
  "cancelled",
];

const INITIAL_SHIPMENT_FORM = {
  shipmentNumber: "",
  carrier: "",
  trackingNumber: "",
  shippingCost: "0",
  currency: "USD",
  estimatedArrival: "",
  notes: "",
};

function Shipments({ user }) {
  const { t, tStatus, formatConvertedMoney, formatDate } = usePreferences();
  const isAdmin = user.role === "admin";
  const isStaff = user.role === "admin" || user.role === "agent";

  const { data: shipments, error, reload } = useData("/shipments");
  const { data: ordersPage } = useData(
    isStaff ? "/order-search?limit=50" : "/order-search?limit=1",
  );

  const [showCreate, setShowCreate] = useState(false);
  const [form, setForm] = useState(INITIAL_SHIPMENT_FORM);
  const [actionError, setActionError] = useState("");
  const [actionMessage, setActionMessage] = useState("");

  const [expandedId, setExpandedId] = useState(null);
  const [shipmentDetails, setShipmentDetails] = useState(null);
  const [editStatus, setEditStatus] = useState("");
  const [editTracking, setEditTracking] = useState("");
  const [editCarrier, setEditCarrier] = useState("");
  const [editCost, setEditCost] = useState("");

  const [selectedOrders, setSelectedOrders] = useState([]);
  const [confirmAction, setConfirmAction] = useState(null);

  async function loadDetails(id) {
    setActionError("");
    if (expandedId === id) {
      setExpandedId(null);
      setShipmentDetails(null);
      return;
    }

    try {
      const details = await request(`/shipments/${id}`);
      setExpandedId(id);
      setShipmentDetails(details);
      setEditStatus(details.status);
      setEditTracking(details.trackingNumber ?? "");
      setEditCarrier(details.carrier ?? "");
      setEditCost(String(details.shippingCost ?? 0));
      setSelectedOrders([]);
    } catch (err) {
      setActionError(err.message);
    }
  }

  async function handleCreate(event) {
    event.preventDefault();
    setActionError("");
    setActionMessage("");

    try {
      await request("/shipments", {
        method: "POST",
        body: JSON.stringify({
          ...(form.shipmentNumber.trim()
            ? { shipmentNumber: form.shipmentNumber.trim() }
            : {}),
          ...(form.carrier.trim() ? { carrier: form.carrier.trim() } : {}),
          ...(form.trackingNumber.trim()
            ? { trackingNumber: form.trackingNumber.trim() }
            : {}),
          shippingCost: Number(form.shippingCost || 0),
          currency: form.currency,
          ...(form.estimatedArrival
            ? { estimatedArrival: form.estimatedArrival }
            : {}),
          ...(form.notes.trim() ? { notes: form.notes.trim() } : {}),
        }),
      });
      setForm(INITIAL_SHIPMENT_FORM);
      setShowCreate(false);
      reload();
    } catch (err) {
      setActionError(err.message);
    }
  }

  async function handleUpdateShipment(event) {
    event.preventDefault();
    if (!shipmentDetails) return;
    setActionError("");
    setActionMessage("");

    try {
      const payload = {
        status: editStatus,
        trackingNumber: editTracking.trim() || null,
        carrier: editCarrier.trim() || null,
      };
      if (isAdmin) {
        payload.shippingCost = Number(editCost || 0);
      }

      const updated = await request(`/shipments/${shipmentDetails.id}`, {
        method: "PATCH",
        body: JSON.stringify(payload),
      });
      setShipmentDetails({ ...shipmentDetails, ...updated });
      setActionMessage(t("shipmentUpdated"));
      reload();
    } catch (err) {
      setActionError(err.message);
    }
  }

  async function handleBulkAssignConfirmed() {
    if (!shipmentDetails) return;
    setConfirmAction(null);
    setActionError("");
    setActionMessage("");

    try {
      const result = await request(
        `/shipments/${shipmentDetails.id}/orders/bulk`,
        {
          method: "POST",
          body: JSON.stringify({ orderIds: selectedOrders }),
        },
      );
      setActionMessage(
        `${result.message} (+${result.addedItems})`,
      );
      setSelectedOrders([]);
      const fresh = await request(`/shipments/${shipmentDetails.id}`);
      setShipmentDetails(fresh);
      reload();
    } catch (err) {
      setActionError(err.message);
    }
  }

  async function handleRemoveItem(shipmentItemId) {
    if (!shipmentDetails) return;
    setActionError("");

    try {
      await request(
        `/shipments/${shipmentDetails.id}/items/${shipmentItemId}`,
        { method: "DELETE" },
      );
      const fresh = await request(`/shipments/${shipmentDetails.id}`);
      setShipmentDetails(fresh);
      reload();
    } catch (err) {
      setActionError(err.message);
    }
  }

  async function handleDeleteConfirmed(shipment) {
    setConfirmAction(null);
    setActionError("");

    try {
      await request(`/shipments/${shipment.id}`, { method: "DELETE" });
      if (expandedId === shipment.id) {
        setExpandedId(null);
        setShipmentDetails(null);
      }
      reload();
    } catch (err) {
      setActionError(err.message);
    }
  }

  function toggleOrderSelection(orderId) {
    setSelectedOrders((prev) =>
      prev.includes(orderId)
        ? prev.filter((id) => id !== orderId)
        : [...prev, orderId],
    );
  }

  const assignableOrders = (ordersPage?.data ?? []).filter(
    (order) => order.status !== "cancelled",
  );

  return (
    <main className="page">
      <div className="dashboard-header">
        <div>
          <h1>{t("shipments")}</h1>
          <p className="dashboard-subtitle">{t("shipmentsSubtitle")}</p>
        </div>
        {isAdmin && (
          <button
            type="button"
            className="primary"
            onClick={() => setShowCreate((open) => !open)}
          >
            {showCreate ? t("hideForm") : t("newShipment")}
          </button>
        )}
      </div>

      {showCreate && isAdmin && (
        <section className="panel-card section-gap">
          <h2>{t("createShipment")}</h2>
          <form className="filters" onSubmit={handleCreate}>
            <label>
              {t("shipmentCode")}
              <input
                maxLength="30"
                placeholder="SHP-016"
                value={form.shipmentNumber}
                onChange={(e) =>
                  setForm({ ...form, shipmentNumber: e.target.value })
                }
              />
            </label>
            <label>
              {t("carrier")}
              <input
                maxLength="100"
                value={form.carrier}
                onChange={(e) => setForm({ ...form, carrier: e.target.value })}
              />
            </label>
            <label>
              {t("trackingNumber")}
              <input
                maxLength="100"
                value={form.trackingNumber}
                onChange={(e) =>
                  setForm({ ...form, trackingNumber: e.target.value })
                }
              />
            </label>
            <label>
              {t("shippingCost")}
              <input
                type="number"
                min="0"
                step="0.01"
                value={form.shippingCost}
                onChange={(e) =>
                  setForm({ ...form, shippingCost: e.target.value })
                }
              />
            </label>
            <label>
              {t("currency")}
              <select
                value={form.currency}
                onChange={(e) => setForm({ ...form, currency: e.target.value })}
              >
                <option value="USD">USD</option>
                <option value="ILS">ILS</option>
              </select>
            </label>
            <label>
              {t("eta")}
              <input
                type="date"
                value={form.estimatedArrival}
                onChange={(e) =>
                  setForm({ ...form, estimatedArrival: e.target.value })
                }
              />
            </label>
            <label>
              {t("notes")}
              <input
                maxLength="300"
                value={form.notes}
                onChange={(e) => setForm({ ...form, notes: e.target.value })}
              />
            </label>
            <button type="submit" className="primary">
              {t("createShipment")}
            </button>
          </form>
        </section>
      )}

      {actionMessage && <p role="status">{actionMessage}</p>}
      {(error || actionError) && (
        <p className="error" role="alert">
          {actionError || error}
        </p>
      )}

      {shipments && shipments.length === 0 && <p>{t("noShipmentsFound")}</p>}
      {shipments && shipments.length > 0 && (
        <div className="table-wrapper">
          <table>
            <thead>
              <tr>
                <th>{t("shipment")}</th>
                <th>{t("carrier")}</th>
                <th>{t("trackingNumber")}</th>
                <th>{t("status")}</th>
                <th>{t("pieces")}</th>
                <th>{t("shipping")}</th>
                <th>{t("eta")}</th>
                <th>{t("actions")}</th>
              </tr>
            </thead>
            <tbody>
              {shipments.map((shipment) => (
                <tr key={shipment.id}>
                  <td>{shipment.shipmentNumber}</td>
                  <td>{shipment.carrier ?? "-"}</td>
                  <td>{shipment.trackingNumber ?? "-"}</td>
                  <td>
                    <span className={`status ${shipment.status}`}>
                      {tStatus(shipment.status)}
                    </span>
                  </td>
                  <td>{shipment.totalPieces}</td>
                  <td>
                    {formatConvertedMoney(
                      shipment.shippingCost,
                      shipment.currency,
                    )}
                  </td>
                  <td>
                    {shipment.estimatedArrival
                      ? formatDate(shipment.estimatedArrival)
                      : "-"}
                  </td>
                  <td className="inline-actions">
                    <button
                      type="button"
                      onClick={() => loadDetails(shipment.id)}
                    >
                      {expandedId === shipment.id
                        ? t("hideItems")
                        : t("viewItems")}
                    </button>
                    {isAdmin && (
                      <button
                        type="button"
                        onClick={() =>
                          setConfirmAction({ type: "delete", shipment })
                        }
                      >
                        {t("deleteShipment")}
                      </button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {shipmentDetails && (
        <section className="panel-card section-gap">
          <div className="panel-header">
            <h2>
              {t("shipmentItemsTitle", {
                number: shipmentDetails.shipmentNumber,
              })}
            </h2>
          </div>

          {isStaff && (
            <form className="filters" onSubmit={handleUpdateShipment}>
              <label>
                {t("status")}
                <select
                  value={editStatus}
                  onChange={(e) => setEditStatus(e.target.value)}
                >
                  {SHIPMENT_STATUSES.map((status) => (
                    <option key={status} value={status}>
                      {tStatus(status)}
                    </option>
                  ))}
                </select>
              </label>
              <label>
                {t("carrier")}
                <input
                  value={editCarrier}
                  onChange={(e) => setEditCarrier(e.target.value)}
                />
              </label>
              <label>
                {t("trackingNumber")}
                <input
                  value={editTracking}
                  onChange={(e) => setEditTracking(e.target.value)}
                />
              </label>
              {isAdmin && (
                <label>
                  {t("shippingCost")}
                  <input
                    type="number"
                    min="0"
                    step="0.01"
                    value={editCost}
                    onChange={(e) => setEditCost(e.target.value)}
                  />
                </label>
              )}
              <button type="submit" className="primary">
                {t("updateShipment")}
              </button>
            </form>
          )}

          {shipmentDetails.items.length === 0 ? (
            <p className="chart-empty">{t("noOrdersFound")}</p>
          ) : (
            <div className="table-wrapper">
              <table>
                <thead>
                  <tr>
                    <th>{t("order")}</th>
                    <th>{t("customer")}</th>
                    <th>{t("item")}</th>
                    <th>{t("quantity")}</th>
                    <th>{t("price")}</th>
                    {isStaff && <th>{t("action")}</th>}
                  </tr>
                </thead>
                <tbody>
                  {shipmentDetails.items.map((item) => (
                    <tr key={item.id}>
                      <td>{item.orderNumber}</td>
                      <td>{item.customerName}</td>
                      <td>{item.productName}</td>
                      <td>{item.quantity}</td>
                      <td>
                        {item.unitPrice !== null
                          ? formatConvertedMoney(item.unitPrice, item.currency)
                          : "-"}
                      </td>
                      {isStaff && (
                        <td>
                          <button
                            type="button"
                            onClick={() => handleRemoveItem(item.id)}
                          >
                            {t("remove")}
                          </button>
                        </td>
                      )}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          {isStaff && assignableOrders.length > 0 && (
            <div className="section-gap">
              <h3>
                {t("bulkAssignTitle", {
                  number: shipmentDetails.shipmentNumber,
                })}
              </h3>
              <div className="table-wrapper">
                <table>
                  <thead>
                    <tr>
                      <th>#</th>
                      <th>{t("order")}</th>
                      <th>{t("customer")}</th>
                      <th>{t("status")}</th>
                      <th>{t("total")}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {assignableOrders.map((order) => (
                      <tr key={order.id}>
                        <td>
                          <input
                            type="checkbox"
                            aria-label={`${t("order")} ${order.orderNumber}`}
                            checked={selectedOrders.includes(order.id)}
                            onChange={() => toggleOrderSelection(order.id)}
                          />
                        </td>
                        <td>{order.orderNumber}</td>
                        <td>{order.customerName}</td>
                        <td>
                          <span className={`status ${order.status}`}>
                            {tStatus(order.status)}
                          </span>
                        </td>
                        <td>
                          {formatConvertedMoney(order.total, order.currency)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <button
                type="button"
                className="primary"
                disabled={selectedOrders.length === 0}
                onClick={() => setConfirmAction({ type: "bulkAssign" })}
              >
                {t("assignSelectedOrders", { count: selectedOrders.length })}
              </button>
            </div>
          )}
        </section>
      )}

      {confirmAction?.type === "delete" && (
        <ConfirmDialog
          title={t("deleteShipment")}
          message={t("deleteShipmentConfirm", {
            number: confirmAction.shipment.shipmentNumber,
          })}
          onConfirm={() => handleDeleteConfirmed(confirmAction.shipment)}
          onCancel={() => setConfirmAction(null)}
        />
      )}

      {confirmAction?.type === "bulkAssign" && shipmentDetails && (
        <ConfirmDialog
          title={t("bulkAssignTitle", {
            number: shipmentDetails.shipmentNumber,
          })}
          message={t("assignOrdersConfirm", {
            count: selectedOrders.length,
            number: shipmentDetails.shipmentNumber,
          })}
          onConfirm={handleBulkAssignConfirmed}
          onCancel={() => setConfirmAction(null)}
        />
      )}
    </main>
  );
}

export default Shipments;
