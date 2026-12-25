import { useState } from "react";
import { Link } from "react-router-dom";
import Pagination from "../components/Pagination";
import { useData } from "../hooks/useData";
import { formatDate, formatMoney, formatStatus } from "../utils/format";

function Invoices() {
  const [page, setPage] = useState(1);
  const { data, error } = useData(`/invoices?page=${page}`);

  return (
    <main className="page">
      <h1>Invoices</h1>
      {error && (
        <p className="error" role="alert">
          {error}
        </p>
      )}
      {data && data.total === 0 && <p>No invoices yet.</p>}
      {data && data.total > 0 && (
        <>
          <div className="table-wrapper">
            <table>
              <thead>
                <tr>
                  <th>Invoice</th>
                  <th>Order</th>
                  <th>Customer</th>
                  <th>Date</th>
                  <th>Payment</th>
                  <th>Total</th>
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
                    <td>{formatStatus(invoice.paymentStatus)}</td>
                    <td>
                      {formatMoney(invoice.totalAmount, invoice.currency)}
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
