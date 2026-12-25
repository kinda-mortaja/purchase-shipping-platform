import { orderStatuses } from "../utils/orderStatuses";
import { formatStatus } from "../utils/format";

function OrderFilters({ onApply }) {
  function handleSubmit(event) {
    event.preventDefault();
    onApply(Object.fromEntries(new FormData(event.target)));
  }

  return (
    <form className="filters" onSubmit={handleSubmit}>
      <label>
        Customer or order number
        <input type="search" name="search" maxLength="100" />
      </label>
      <label>
        Status
        <select name="status">
          <option value="">All</option>
          {orderStatuses.map((status) => (
            <option key={status} value={status}>
              {formatStatus(status)}
            </option>
          ))}
        </select>
      </label>
      <label>
        Shipment number
        <input name="shipmentNumber" maxLength="30" />
      </label>
      <label>
        Sort by
        <select name="sortBy">
          <option value="createdAt">Date</option>
          <option value="total">Total</option>
        </select>
      </label>
      <label>
        Order
        <select name="sortOrder">
          <option value="DESC">Descending</option>
          <option value="ASC">Ascending</option>
        </select>
      </label>
      <button type="submit" className="primary">
        Search
      </button>
    </form>
  );
}

export default OrderFilters;
