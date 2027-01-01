import { Link } from "react-router-dom";
import StatCard from "../components/StatCard";
import StatusChart from "../components/StatusChart";
import { usePreferences } from "../context/usePreferences";
import { useData } from "../hooks/useData";

function Dashboard({ user }) {
  const { data, error, reload } = useData("/dashboard");
  const { t, tStatus, formatConvertedMoney, formatDate } = usePreferences();
  const isCustomer = user.role === "customer";

  if (error) {
    return (
      <main className="page">
        <p className="error" role="alert">
          {error}
        </p>
      </main>
    );
  }

  if (!data) {
    return <p className="page">{t("loadingDashboard")}</p>;
  }

  const {
    summary,
    ordersByStatus,
    shipmentsByStatus,
    invoicesByPaymentStatus,
    activeShipments,
    recentOrders,
  } = data;

  return (
    <main className="page dashboard-page">
      <div className="dashboard-header">
        <div>
          <h1>{t("dashboard")}</h1>
          <p className="dashboard-subtitle">{t("dashboardSubtitle")}</p>
        </div>
        <div className="dashboard-actions">
          <span className="role-badge">{tStatus(user.role)}</span>
          <button type="button" onClick={reload}>
            {t("refresh")}
          </button>
        </div>
      </div>

      <section className="kpi-grid" aria-label={t("dashboard")}>
        <StatCard
          label={t("totalOrders")}
          value={summary.totalOrders}
          hint={`${summary.totalItemLines} ${t("itemEntriesSuffix")}`}
        />
        <StatCard
          label={t("totalPieces")}
          value={summary.totalItems}
          hint={t("requestedUnits")}
        />
        <StatCard
          label={t("activeShipmentsCard")}
          value={summary.activeShipmentsCount}
          hint={t("inProgressBatches")}
          tone="accent"
        />
        <StatCard
          label={t("estimatedItemsValue")}
          value={formatConvertedMoney(
            summary.totalEstimatedAmount,
            summary.currency,
          )}
          hint={t("beforeCommissionShipping")}
        />
        <StatCard
          label={t("invoicedTotal")}
          value={formatConvertedMoney(
            summary.totalInvoicedAmount,
            summary.currency,
          )}
          hint={`${summary.paidInvoicesCount} ${t("paid")} · ${summary.unpaidInvoicesCount} ${t("pending")}`}
        />
      </section>

      <div className="charts-grid">
        <StatusChart
          variant="donut"
          title={t("ordersByStatus")}
          items={ordersByStatus}
          emptyText={t("noOrdersYet")}
        />
        <StatusChart
          variant="bar"
          title={t("shipmentsByStatus")}
          items={shipmentsByStatus}
          emptyText={t("noShipmentsYet")}
        />
        <StatusChart
          variant="bar"
          title={t("invoicesPaymentStatus")}
          items={invoicesByPaymentStatus}
          currency={summary.currency}
          emptyText={t("noInvoicesIssued")}
        />
      </div>

      <div className="dashboard-panels">
        <section className="panel-card">
          <div className="panel-header">
            <h2>{t("activeShipments")}</h2>
          </div>
          {activeShipments.length === 0 ? (
            <p className="chart-empty">{t("noActiveShipments")}</p>
          ) : (
            <div className="table-wrapper">
              <table>
                <thead>
                  <tr>
                    <th>{t("shipment")}</th>
                    <th>{t("carrier")}</th>
                    <th>{t("status")}</th>
                    <th>{t("items")}</th>
                    <th>{t("shipping")}</th>
                    <th>{t("eta")}</th>
                  </tr>
                </thead>
                <tbody>
                  {activeShipments.map((shipment) => (
                    <tr key={shipment.id}>
                      <td>{shipment.shipmentNumber}</td>
                      <td>{shipment.carrier ?? "-"}</td>
                      <td>
                        <span className={`status ${shipment.status}`}>
                          {tStatus(shipment.status)}
                        </span>
                      </td>
                      <td>{shipment.itemsCount}</td>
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
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>

        <section className="panel-card">
          <div className="panel-header">
            <h2>{t("recentOrders")}</h2>
            <Link to="/orders">{t("viewAll")}</Link>
          </div>
          {recentOrders.length === 0 ? (
            <p className="chart-empty">{t("noOrdersFound")}</p>
          ) : (
            <div className="table-wrapper">
              <table>
                <thead>
                  <tr>
                    <th>{t("order")}</th>
                    <th>{t("customer")}</th>
                    <th>{t("status")}</th>
                    <th>{t("pieces")}</th>
                    <th>{t("total")}</th>
                    {!isCustomer && <th>{t("action")}</th>}
                  </tr>
                </thead>
                <tbody>
                  {recentOrders.map((order) => (
                    <tr key={order.id}>
                      <td>{order.orderNumber}</td>
                      <td>{order.customerName}</td>
                      <td>
                        <span className={`status ${order.status}`}>
                          {tStatus(order.status)}
                        </span>
                      </td>
                      <td>{order.itemsCount}</td>
                      <td>
                        {formatConvertedMoney(order.total, order.currency)}
                      </td>
                      {!isCustomer && (
                        <td>
                          <Link to={`/calculator/${order.id}`}>
                            {t("calculate")}
                          </Link>
                        </td>
                      )}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      </div>
    </main>
  );
}

export default Dashboard;
