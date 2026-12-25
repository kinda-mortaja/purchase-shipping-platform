import { useParams } from "react-router-dom";
import ItemNoteForm from "../components/ItemNoteForm";
import { useData } from "../hooks/useData";

function ItemNotes() {
  const { orderId } = useParams();
  const { data, error } = useData(`/item-notes/orders/${orderId}`);

  if (error) {
    return (
      <p className="page error" role="alert">
        {error}
      </p>
    );
  }

  if (!data) {
    return <p className="page">Loading...</p>;
  }

  return (
    <main className="page">
      <h1>Notes for order {data.orderNumber}</h1>
      <p>Add another size or color in case an item is out of stock.</p>
      {data.items.map((item) => (
        <ItemNoteForm key={item.orderItemId} item={item} />
      ))}
    </main>
  );
}

export default ItemNotes;
