import { useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import InvoiceSummary from "../components/InvoiceSummary";
import { usePreferences } from "../context/usePreferences";
import { request } from "../services/api";

function Calculator() {
  const { t } = usePreferences();
  const { orderId } = useParams();
  const navigate = useNavigate();
  const [commissionRate, setCommissionRate] = useState("");
  const [otherFees, setOtherFees] = useState("0");
  const [result, setResult] = useState(null);
  const [error, setError] = useState("");

  async function sendInvoice(path) {
    setError("");

    try {
      return await request(path, {
        method: "POST",
        body: JSON.stringify({
          orderId: Number(orderId),
          commissionRate: Number(commissionRate),
          otherFees: Number(otherFees),
        }),
      });
    } catch (err) {
      setError(err.message);
      return null;
    }
  }

  async function handleCalculate(event) {
    event.preventDefault();
    setResult(await sendInvoice("/invoices/calculate"));
  }

  async function handleSave() {
    const saved = await sendInvoice("/invoices");

    if (saved) {
      navigate(`/invoices/${saved.invoice.id}`);
    }
  }

  return (
    <main className="page">
      <h1>{t("costCalculator")}</h1>
      <form className="filters" onSubmit={handleCalculate}>
        <label>
          {t("commissionPercent")}
          <input
            type="number"
            min="0"
            max="100"
            step="0.01"
            required
            value={commissionRate}
            onChange={(event) => {
              setCommissionRate(event.target.value);
              setResult(null);
            }}
          />
        </label>
        <label>
          {t("otherFees")}
          <input
            type="number"
            min="0"
            max="100000"
            step="0.01"
            required
            value={otherFees}
            onChange={(event) => {
              setOtherFees(event.target.value);
              setResult(null);
            }}
          />
        </label>
        <button type="submit" className="primary">
          {t("calculate")}
        </button>
      </form>
      {error && (
        <p className="error" role="alert">
          {error}
        </p>
      )}
      {result && (
        <>
          <h2>
            {t("order")} {result.orderNumber}
          </h2>
          <InvoiceSummary items={result.items} invoice={result} />
          <button type="button" className="primary" onClick={handleSave}>
            {t("saveInvoice")}
          </button>
        </>
      )}
    </main>
  );
}

export default Calculator;
