import { useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import ConfirmDialog from "../components/ConfirmDialog";
import { usePreferences } from "../context/usePreferences";
import { useData } from "../hooks/useData";
import { request } from "../services/api";

const EMPTY_ITEM = {
  productName: "",
  productUrl: "",
  quantity: "1",
  unitPrice: "",
  currency: "USD",
  notes: "",
};

function OrderDetails({ user }) {
  const { id } = useParams();
  const navigate = useNavigate();
  const { t, tStatus, formatConvertedMoney } = usePreferences();

  const isAdmin = user.role === "admin";
  const isCustomer = user.role === "customer";

  const { data: order, error, reload } = useData(`/orders/${id}`);
  const { data: agents } = useData(isAdmin ? "/users?role=agent" : null);

  const [actionError, setActionError] = useState("");
  const [actionMessage, setActionMessage] = useState("");

  const [selectedAgentId, setSelectedAgentId] = useState("");
  const [newItem, setNewItem] = useState(EMPTY_ITEM);
  const [editingItemId, setEditingItemId] = useState(null);
  const [editItemForm, setEditItemForm] = useState(EMPTY_ITEM);

  const [activeNoteItem, setActiveNoteItem] = useState(null);
  const [itemNoteData, setItemNoteData] = useState({
    alternatives: [],
    notes: "",
  });
  const [confirmDeleteOrder, setConfirmDeleteOrder] = useState(false);

  if (error) {
    return (
      <main className="page">
        <p className="error" role="alert">
          {error}
        </p>
        <Link to="/orders">{t("backToOrders")}</Link>
      </main>
    );
  }

  if (!order) {
    return <p className="page">{t("loading")}</p>;
  }

  const canEditItems =
    isAdmin || (isCustomer && order.status === "pending");

  async function handleAssignAgent(event) {
    event.preventDefault();
    if (!selectedAgentId) return;
    setActionError("");
    setActionMessage("");

    try {
      await request(`/orders/${order.id}/assign`, {
        method: "POST",
        body: JSON.stringify({ agentId: Number(selectedAgentId) }),
      });
      reload();
    } catch (err) {
      setActionError(err.message);
    }
  }

  async function handleAddItem(event) {
    event.preventDefault();
    setActionError("");

    try {
      await request(`/orders/${order.id}/items`, {
        method: "POST",
        body: JSON.stringify({
          productName: newItem.productName.trim(),
          ...(newItem.productUrl.trim()
            ? { productUrl: newItem.productUrl.trim() }
            : {}),
          quantity: Number(newItem.quantity || 1),
          ...(newItem.unitPrice !== ""
            ? { unitPrice: Number(newItem.unitPrice) }
            : {}),
          currency: newItem.currency,
          ...(newItem.notes.trim() ? { notes: newItem.notes.trim() } : {}),
        }),
      });
      setNewItem(EMPTY_ITEM);
      reload();
    } catch (err) {
      setActionError(err.message);
    }
  }

  function startEditItem(item) {
    setEditingItemId(item.id);
    setEditItemForm({
      productName: item.productName,
      productUrl: item.productUrl ?? "",
      quantity: String(item.quantity),
      unitPrice: item.unitPrice !== null ? String(item.unitPrice) : "",
      currency: item.currency ?? "USD",
      notes: item.notes ?? "",
    });
  }

  async function handleSaveItemEdit(event) {
    event.preventDefault();
    setActionError("");

    try {
      await request(`/orders/${order.id}/items/${editingItemId}`, {
        method: "PATCH",
        body: JSON.stringify({
          productName: editItemForm.productName.trim(),
          ...(editItemForm.productUrl.trim()
            ? { productUrl: editItemForm.productUrl.trim() }
            : {}),
          quantity: Number(editItemForm.quantity || 1),
          ...(editItemForm.unitPrice !== ""
            ? { unitPrice: Number(editItemForm.unitPrice) }
            : {}),
          currency: editItemForm.currency,
          notes: editItemForm.notes.trim(),
        }),
      });
      setEditingItemId(null);
      reload();
    } catch (err) {
      setActionError(err.message);
    }
  }

  async function handleDeleteItem(itemId) {
    setActionError("");
    try {
      await request(`/orders/${order.id}/items/${itemId}`, {
        method: "DELETE",
      });
      reload();
    } catch (err) {
      setActionError(err.message);
    }
  }

  async function handleDeleteOrder() {
    setConfirmDeleteOrder(false);
    setActionError("");

    try {
      await request(`/orders/${order.id}`, { method: "DELETE" });
      navigate("/orders");
    } catch (err) {
      setActionError(err.message);
    }
  }

  async function openItemNotes(item) {
    setActionError("");
    setActionMessage("");

    try {
      const data = await request(`/item-notes/${item.id}`);
      setActiveNoteItem(item);
      setItemNoteData({
        alternatives: data.alternatives ?? [],
        notes: data.notes ?? "",
      });
    } catch (err) {
      setActionError(err.message);
    }
  }

  async function handleSaveItemNotes(event) {
    event.preventDefault();
    if (!activeNoteItem) return;
    setActionError("");
    setActionMessage("");

    try {
      await request(`/item-notes/${activeNoteItem.id}`, {
        method: "PUT",
        body: JSON.stringify({
          alternatives: itemNoteData.alternatives.filter(
            (alt) => alt.size || alt.color || alt.note,
          ),
          notes: itemNoteData.notes,
        }),
      });
      setActionMessage(t("alternativesSaved"));
    } catch (err) {
      setActionError(err.message);
    }
  }

  function updateAlternative(index, field, value) {
    setItemNoteData((prev) => ({
      ...prev,
      alternatives: prev.alternatives.map((alt, idx) =>
        idx === index ? { ...alt, [field]: value } : alt,
      ),
    }));
  }

  return (
    <main className="page">
      <div className="dashboard-header">
        <div>
          <h1>
            {t("orderDetails")}: {order.orderNumber}
          </h1>
          <p className="dashboard-subtitle">
            {t("customer")}: {order.customer?.fullName ?? "-"} ·{" "}
            {t("assignedAgent")}: {order.agent?.fullName ?? t("unassigned")}
          </p>
        </div>
        <div className="dashboard-actions">
          <span className={`status ${order.status}`}>
            {tStatus(order.status)}
          </span>
          <Link to="/orders">{t("backToOrders")}</Link>
          {canEditItems && (
            <button
              type="button"
              onClick={() => setConfirmDeleteOrder(true)}
            >
              {t("deleteOrder")}
            </button>
          )}
        </div>
      </div>

      {order.notes && (
        <p className="section-gap">
          <strong>{t("orderNotes")}:</strong> {order.notes}
        </p>
      )}

      {isAdmin && Array.isArray(agents) && agents.length > 0 && (
        <form className="filters" onSubmit={handleAssignAgent}>
          <label>
            {t("assignAgent")}
            <select
              value={selectedAgentId || String(order.agent?.id ?? "")}
              onChange={(e) => setSelectedAgentId(e.target.value)}
            >
              <option value="">{t("unassigned")}</option>
              {agents.map((agent) => (
                <option key={agent.id} value={agent.id}>
                  {agent.fullName}
                </option>
              ))}
            </select>
          </label>
          <button type="submit" className="primary">
            {t("assignAgent")}
          </button>
        </form>
      )}

      {actionMessage && <p role="status">{actionMessage}</p>}
      {actionError && (
        <p className="error" role="alert">
          {actionError}
        </p>
      )}

      <div className="table-wrapper">
        <table>
          <thead>
            <tr>
              <th>{t("productName")}</th>
              <th>{t("quantity")}</th>
              <th>{t("unitPrice")}</th>
              <th>{t("total")}</th>
              <th>{t("notes")}</th>
              <th>{t("actions")}</th>
            </tr>
          </thead>
          <tbody>
            {order.items.map((item) => (
              <tr key={item.id}>
                <td>
                  {item.productUrl ? (
                    <a
                      href={item.productUrl}
                      target="_blank"
                      rel="noreferrer"
                    >
                      {item.productName}
                    </a>
                  ) : (
                    item.productName
                  )}
                </td>
                <td>{item.quantity}</td>
                <td>
                  {item.unitPrice !== null
                    ? formatConvertedMoney(item.unitPrice, item.currency)
                    : "-"}
                </td>
                <td>
                  {item.unitPrice !== null
                    ? formatConvertedMoney(
                        Number(item.unitPrice) * item.quantity,
                        item.currency,
                      )
                    : "-"}
                </td>
                <td>{item.notes ?? "-"}</td>
                <td className="inline-actions">
                  <button type="button" onClick={() => openItemNotes(item)}>
                    {t("itemAlternativesTitle").split(" ")[0]}
                  </button>
                  {canEditItems && (
                    <>
                      <button
                        type="button"
                        onClick={() => startEditItem(item)}
                      >
                        {t("editItem")}
                      </button>
                      {order.items.length > 1 && (
                        <button
                          type="button"
                          onClick={() => handleDeleteItem(item.id)}
                        >
                          {t("remove")}
                        </button>
                      )}
                    </>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {editingItemId && canEditItems && (
        <section className="panel-card section-gap">
          <h2>{t("editItem")}</h2>
          <form className="filters" onSubmit={handleSaveItemEdit}>
            <label>
              {t("productName")}
              <input
                required
                maxLength="200"
                value={editItemForm.productName}
                onChange={(e) =>
                  setEditItemForm({
                    ...editItemForm,
                    productName: e.target.value,
                  })
                }
              />
            </label>
            <label>
              {t("productUrl")}
              <input
                type="url"
                value={editItemForm.productUrl}
                onChange={(e) =>
                  setEditItemForm({
                    ...editItemForm,
                    productUrl: e.target.value,
                  })
                }
              />
            </label>
            <label>
              {t("quantity")}
              <input
                type="number"
                min="1"
                required
                value={editItemForm.quantity}
                onChange={(e) =>
                  setEditItemForm({
                    ...editItemForm,
                    quantity: e.target.value,
                  })
                }
              />
            </label>
            <label>
              {t("unitPrice")}
              <input
                type="number"
                min="0"
                step="0.01"
                value={editItemForm.unitPrice}
                onChange={(e) =>
                  setEditItemForm({
                    ...editItemForm,
                    unitPrice: e.target.value,
                  })
                }
              />
            </label>
            <label>
              {t("notes")}
              <input
                value={editItemForm.notes}
                onChange={(e) =>
                  setEditItemForm({ ...editItemForm, notes: e.target.value })
                }
              />
            </label>
            <button type="submit" className="primary">
              {t("saveChanges")}
            </button>
            <button type="button" onClick={() => setEditingItemId(null)}>
              {t("cancel")}
            </button>
          </form>
        </section>
      )}

      {canEditItems && (
        <section className="panel-card section-gap">
          <h2>{t("addItem")}</h2>
          <form className="filters" onSubmit={handleAddItem}>
            <label>
              {t("productName")}
              <input
                required
                maxLength="200"
                value={newItem.productName}
                onChange={(e) =>
                  setNewItem({ ...newItem, productName: e.target.value })
                }
              />
            </label>
            <label>
              {t("productUrl")}
              <input
                type="url"
                value={newItem.productUrl}
                onChange={(e) =>
                  setNewItem({ ...newItem, productUrl: e.target.value })
                }
              />
            </label>
            <label>
              {t("quantity")}
              <input
                type="number"
                min="1"
                required
                value={newItem.quantity}
                onChange={(e) =>
                  setNewItem({ ...newItem, quantity: e.target.value })
                }
              />
            </label>
            <label>
              {t("unitPrice")}
              <input
                type="number"
                min="0"
                step="0.01"
                value={newItem.unitPrice}
                onChange={(e) =>
                  setNewItem({ ...newItem, unitPrice: e.target.value })
                }
              />
            </label>
            <label>
              {t("notes")}
              <input
                value={newItem.notes}
                onChange={(e) =>
                  setNewItem({ ...newItem, notes: e.target.value })
                }
              />
            </label>
            <button type="submit" className="primary">
              {t("addItem")}
            </button>
          </form>
        </section>
      )}

      {activeNoteItem && (
        <section className="panel-card section-gap">
          <div className="panel-header">
            <h2>
              {t("itemAlternativesTitle")} - {activeNoteItem.productName}
            </h2>
            <button type="button" onClick={() => setActiveNoteItem(null)}>
              {t("close")}
            </button>
          </div>
          <form className="preferences-form" onSubmit={handleSaveItemNotes}>
            {itemNoteData.alternatives.map((alt, idx) => (
              <div key={idx} className="filters">
                <label>
                  {t("altSize")}
                  <input
                    maxLength="60"
                    value={alt.size ?? ""}
                    onChange={(e) =>
                      updateAlternative(idx, "size", e.target.value)
                    }
                  />
                </label>
                <label>
                  {t("altColor")}
                  <input
                    maxLength="60"
                    value={alt.color ?? ""}
                    onChange={(e) =>
                      updateAlternative(idx, "color", e.target.value)
                    }
                  />
                </label>
                <label>
                  {t("altNote")}
                  <input
                    maxLength="300"
                    value={alt.note ?? ""}
                    onChange={(e) =>
                      updateAlternative(idx, "note", e.target.value)
                    }
                  />
                </label>
                <button
                  type="button"
                  onClick={() =>
                    setItemNoteData((prev) => ({
                      ...prev,
                      alternatives: prev.alternatives.filter(
                        (_, i) => i !== idx,
                      ),
                    }))
                  }
                >
                  {t("remove")}
                </button>
              </div>
            ))}
            <div>
              <button
                type="button"
                onClick={() =>
                  setItemNoteData((prev) => ({
                    ...prev,
                    alternatives: [
                      ...prev.alternatives,
                      { size: "", color: "", note: "" },
                    ],
                  }))
                }
              >
                {t("addAlternative")}
              </button>
            </div>
            <label>
              {t("notes")}
              <input
                maxLength="1000"
                value={itemNoteData.notes}
                onChange={(e) =>
                  setItemNoteData((prev) => ({
                    ...prev,
                    notes: e.target.value,
                  }))
                }
              />
            </label>
            <button type="submit" className="primary">
              {t("saveAlternatives")}
            </button>
          </form>
        </section>
      )}

      {confirmDeleteOrder && (
        <ConfirmDialog
          title={t("deleteOrder")}
          message={t("deleteOrderConfirm", { number: order.orderNumber })}
          onConfirm={handleDeleteOrder}
          onCancel={() => setConfirmDeleteOrder(false)}
        />
      )}
    </main>
  );
}

export default OrderDetails;
