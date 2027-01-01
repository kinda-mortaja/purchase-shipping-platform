import { useState } from "react";
import { Link } from "react-router-dom";
import OrderFilters from "../components/OrderFilters";
import Pagination from "../components/Pagination";
import { usePreferences } from "../context/usePreferences";
import { useData } from "../hooks/useData";
import { request } from "../services/api";

const EMPTY_NEW_ITEM = {
  productName: "",
  productUrl: "",
  quantity: "1",
  unitPrice: "",
  currency: "USD",
  notes: "",
};

function Orders({ user }) {
  const { t, tStatus, formatConvertedMoney, formatDate } = usePreferences();
  const isCustomer = user.role === "customer";
  const [filters, setFilters] = useState({});
  const [page, setPage] = useState(1);

  const [showCreate, setShowCreate] = useState(false);
  const [orderNotes, setOrderNotes] = useState("");
  const [items, setItems] = useState([{ ...EMPTY_NEW_ITEM }]);
  const [createError, setCreateError] = useState("");

  const params = new URLSearchParams({ page });
  Object.entries(filters).forEach(([name, value]) => {
    if (value) {
      params.set(name, value);
    }
  });

  const { data, error, reload } = useData(`/order-search?${params}`);

  function handleApply(newFilters) {
    setFilters(newFilters);
    setPage(1);
  }

  function updateItemField(index, field, value) {
    setItems((prev) =>
      prev.map((item, idx) =>
        idx === index ? { ...item, [field]: value } : item,
      ),
    );
  }

  async function handleCreateOrder(event) {
    event.preventDefault();
    setCreateError("");

    try {
      await request("/orders", {
        method: "POST",
        body: JSON.stringify({
          ...(orderNotes.trim() ? { notes: orderNotes.trim() } : {}),
          items: items.map((item) => ({
            productName: item.productName.trim(),
            ...(item.productUrl.trim()
              ? { productUrl: item.productUrl.trim() }
              : {}),
            quantity: Number(item.quantity || 1),
            ...(item.unitPrice !== ""
              ? { unitPrice: Number(item.unitPrice) }
              : {}),
            currency: item.currency,
            ...(item.notes.trim() ? { notes: item.notes.trim() } : {}),
          })),
        }),
      });
      setOrderNotes("");
      setItems([{ ...EMPTY_NEW_ITEM }]);
      setShowCreate(false);
      setPage(1);
      reload();
    } catch (err) {
      setCreateError(err.message);
    }
  }

  return (
    <main className="page">
      <div className="dashboard-header">
        <h1>{t("orders")}</h1>
        <button
          type="button"
          className="primary"
          onClick={() => setShowCreate((open) => !open)}
        >
          {showCreate ? t("hideForm") : t("newOrder")}
        </button>
      </div>

      {showCreate && (
        <section className="panel-card section-gap">
          <h2>{t("newOrder")}</h2>
          <form className="preferences-form" onSubmit={handleCreateOrder}>
            <label>
              {t("orderNotes")}
              <input
                maxLength="500"
                value={orderNotes}
                onChange={(e) => setOrderNotes(e.target.value)}
              />
            </label>
            {items.map((item, index) => (
              <div key={index} className="filters">
                <label>
                  {t("productName")}
                  <input
                    required
                    maxLength="200"
                    value={item.productName}
                    onChange={(e) =>
                      updateItemField(index, "productName", e.target.value)
                    }
                  />
                </label>
                <label>
                  {t("productUrl")}
                  <input
                    type="url"
                    value={item.productUrl}
                    onChange={(e) =>
                      updateItemField(index, "productUrl", e.target.value)
                    }
                  />
                </label>
                <label>
                  {t("quantity")}
                  <input
                    type="number"
                    min="1"
                    required
                    value={item.quantity}
                    onChange={(e) =>
                      updateItemField(index, "quantity", e.target.value)
                    }
                  />
                </label>
                <label>
                  {t("unitPrice")}
                  <input
                    type="number"
                    min="0"
                    step="0.01"
                    value={item.unitPrice}
                    onChange={(e) =>
                      updateItemField(index, "unitPrice", e.target.value)
                    }
                  />
                </label>
                <label>
                  {t("notes")}
                  <input
                    value={item.notes}
                    onChange={(e) =>
                      updateItemField(index, "notes", e.target.value)
                    }
                  />
                </label>
                {items.length > 1 && (
                  <button
                    type="button"
                    onClick={() =>
                      setItems((prev) => prev.filter((_, i) => i !== index))
                    }
                  >
                    {t("remove")}
                  </button>
                )}
              </div>
            ))}
            {createError && (
              <p className="error" role="alert">
                {createError}
              </p>
            )}
            <div className="inline-actions">
              <button
                type="button"
                onClick={() =>
                  setItems((prev) => [...prev, { ...EMPTY_NEW_ITEM }])
                }
              >
                {t("addItem")}
              </button>
              <button type="submit" className="primary">
                {t("createOrder")}
              </button>
            </div>
          </form>
        </section>
      )}

      <OrderFilters onApply={handleApply} />
      {error && (
        <p className="error" role="alert">
          {error}
        </p>
      )}
      {data && data.total === 0 && <p>{t("noOrdersFound")}</p>}
      {data && data.total > 0 && (
        <>
          <div className="table-wrapper">
            <table>
              <thead>
                <tr>
                  <th>{t("order")}</th>
                  <th>{t("customer")}</th>
                  <th>{t("status")}</th>
                  <th>{t("shipment")}</th>
                  <th>{t("date")}</th>
                  <th>{t("total")}</th>
                  <th>{t("actions")}</th>
                </tr>
              </thead>
              <tbody>
                {data.data.map((order) => (
                  <tr key={order.id}>
                    <td>{order.orderNumber}</td>
                    <td>{order.customerName}</td>
                    <td>
                      <span className={`status ${order.status}`}>
                        {tStatus(order.status)}
                      </span>
                    </td>
                    <td>{order.shipmentNumber ?? "-"}</td>
                    <td>{formatDate(order.createdAt)}</td>
                    <td>
                      {formatConvertedMoney(order.total, order.currency)}
                    </td>
                    <td className="inline-actions">
                      <Link to={`/orders/${order.id}`}>
                        {t("viewManage")}
                      </Link>
                      {!isCustomer && (
                        <Link to={`/calculator/${order.id}`}>
                          {t("calculate")}
                        </Link>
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
