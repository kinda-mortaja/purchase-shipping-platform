import { useState } from "react";
import { Link } from "react-router-dom";
import Pagination from "../components/Pagination";
import { usePreferences } from "../context/usePreferences";
import { useData } from "../hooks/useData";

function Invoices() {
  const { t, tStatus, formatConvertedMoney, formatDate } = usePreferences();
  const [page, setPage] = useState(1);
  const { data, error } = useData(`/invoices?page=${page}`);

  return (
    <main className="page">
      <h1>{t("invoices")}</h1>
      {error && (
        <p className="error" role="alert">
          {error}
        </p>
      )}
      {data && data.total === 0 && <p>{t("noInvoicesYet")}</p>}
      {data && data.total > 0 && (
        <>
          <div className="table-wrapper">
            <table>
              <thead>
                <tr>
                  <th>{t("invoice")}</th>
                  <th>{t("order")}</th>
                  <th>{t("customer")}</th>
                  <th>{t("date")}</th>
                  <th>{t("payment")}</th>
                  <th>{t("total")}</th>
                </tr>
              </thead>
              <tbody>
                {data.data.map((invoice) => (
                  <tr key={invoice.id}>
                    <td>
                      <Link to={`/invoices/${invoice.id}`}>
                        {invoice.invoiceNumber}
                      </Link>
                    </td>
                    <td>{invoice.order.orderNumber}</td>
                    <td>{invoice.order.customer.fullName}</td>
                    <td>{formatDate(invoice.createdAt)}</td>
                    <td>{tStatus(invoice.paymentStatus)}</td>
                    <td>
                      {formatConvertedMoney(
                        invoice.totalAmount,
                        invoice.currency,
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

export default Invoices;
