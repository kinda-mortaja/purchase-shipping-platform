import { usePreferences } from "../context/usePreferences";
import { orderStatuses } from "../utils/orderStatuses";

function OrderFilters({ onApply }) {
  const { t, tStatus } = usePreferences();

  function handleSubmit(event) {
    event.preventDefault();
    onApply(Object.fromEntries(new FormData(event.target)));
  }

  return (
    <form className="filters" onSubmit={handleSubmit}>
      <label>
        {t("customerOrOrderNumber")}
        <input type="search" name="search" maxLength="100" />
      </label>
      <label>
        {t("status")}
        <select name="status">
          <option value="">{t("all")}</option>
          {orderStatuses.map((status) => (
            <option key={status} value={status}>
              {tStatus(status)}
            </option>
          ))}
        </select>
      </label>
      <label>
        {t("shipmentNumber")}
        <input name="shipmentNumber" maxLength="30" />
      </label>
      <label>
        {t("sortBy")}
        <select name="sortBy">
          <option value="createdAt">{t("date")}</option>
          <option value="total">{t("total")}</option>
        </select>
      </label>
      <label>
        {t("sortOrder")}
        <select name="sortOrder">
          <option value="DESC">{t("descending")}</option>
          <option value="ASC">{t("ascending")}</option>
        </select>
      </label>
      <button type="submit" className="primary">
        {t("search")}
      </button>
    </form>
  );
}

export default OrderFilters;
