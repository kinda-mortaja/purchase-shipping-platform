import { formatMoney } from "../utils/format";

function InvoiceSummary({ items, invoice }) {
  const { currency } = invoice;

  return (
    <div className="table-wrapper">
      <table>
        <thead>
          <tr>
            <th>Item</th>
            <th>Quantity</th>
            <th>Price</th>
            <th>Total</th>
          </tr>
        </thead>
        <tbody>
          {items.map((item) => (
            <tr key={item.id}>
              <td>{item.productName}</td>
              <td>{item.quantity}</td>
              <td>{formatMoney(item.unitPrice, currency)}</td>
              <td>{formatMoney(item.unitPrice * item.quantity, currency)}</td>
            </tr>
          ))}
        </tbody>
        <tfoot>
          <tr>
            <td colSpan="3">Items total</td>
            <td>{formatMoney(invoice.subtotal, currency)}</td>
          </tr>
          <tr>
            <td colSpan="3">Commission</td>
            <td>{formatMoney(invoice.commissionAmount, currency)}</td>
          </tr>
          <tr>
            <td colSpan="3">Shipping</td>
            <td>{formatMoney(invoice.shippingAmount, currency)}</td>
          </tr>
          <tr>
            <td colSpan="3">Other fees</td>
            <td>{formatMoney(invoice.otherFees, currency)}</td>
          </tr>
          <tr className="total">
            <td colSpan="3">Invoice total</td>
            <td>{formatMoney(invoice.totalAmount, currency)}</td>
          </tr>
        </tfoot>
      </table>
    </div>
  );
}

export default InvoiceSummary;
