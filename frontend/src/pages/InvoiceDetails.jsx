import { useParams } from "react-router-dom";
import InvoiceSummary from "../components/InvoiceSummary";
import { useData } from "../hooks/useData";

function InvoiceDetails() {
  const { id } = useParams();
  const { data: invoice, error } = useData(`/invoices/${id}`);

  if (error) {
    return (
      <p className="page error" role="alert">
        {error}
      </p>
    );
  }

  if (!invoice) {
    return <p className="page">Loading...</p>;
  }

  return (
    <main className="page">
      <h1>Invoice {invoice.invoiceNumber}</h1>
      <p>
        Order {invoice.order.orderNumber}, {invoice.order.customer.fullName}
      </p>
      <InvoiceSummary items={invoice.order.items} invoice={invoice} />
    </main>
  );
}

export default InvoiceDetails;
