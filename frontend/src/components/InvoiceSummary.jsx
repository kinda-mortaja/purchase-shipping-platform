import { usePreferences } from "../context/usePreferences";

function InvoiceSummary({ items, invoice }) {
  const { t, formatConvertedMoney } = usePreferences();
  const { currency } = invoice;

  return (
    <div className="table-wrapper">
      <table>
        <thead>
          <tr>
            <th>{t("item")}</th>
            <th>{t("quantity")}</th>
            <th>{t("price")}</th>
            <th>{t("total")}</th>
          </tr>
        </thead>
        <tbody>
          {items.map((item) => (
            <tr key={item.id}>
              <td>{item.productName}</td>
              <td>{item.quantity}</td>
              <td>{formatConvertedMoney(item.unitPrice, currency)}</td>
              <td>
                {formatConvertedMoney(item.unitPrice * item.quantity, currency)}
              </td>
            </tr>
          ))}
        </tbody>
        <tfoot>
          <tr>
            <td colSpan="3">{t("itemsTotal")}</td>
            <td>{formatConvertedMoney(invoice.subtotal, currency)}</td>
          </tr>
          <tr>
            <td colSpan="3">{t("commission")}</td>
            <td>{formatConvertedMoney(invoice.commissionAmount, currency)}</td>
          </tr>
          <tr>
            <td colSpan="3">{t("shipping")}</td>
            <td>{formatConvertedMoney(invoice.shippingAmount, currency)}</td>
          </tr>
          <tr>
            <td colSpan="3">{t("otherFees")}</td>
            <td>{formatConvertedMoney(invoice.otherFees, currency)}</td>
          </tr>
          <tr className="total">
            <td colSpan="3">{t("invoiceTotal")}</td>
            <td>{formatConvertedMoney(invoice.totalAmount, currency)}</td>
          </tr>
        </tfoot>
      </table>
    </div>
  );
}

export default InvoiceSummary;
