import { useState } from "react";
import { request } from "../services/api";

function ItemNoteForm({ item }) {
  const [alternatives, setAlternatives] = useState(item.alternatives);
  const [notes, setNotes] = useState(item.notes);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  function updateAlternative(index, field, value) {
    setAlternatives(
      alternatives.map((alternative, i) =>
        i === index ? { ...alternative, [field]: value } : alternative,
      ),
    );
  }

  async function handleSubmit(event) {
    event.preventDefault();
    setMessage("");
    setError("");

    try {
      const result = await request(`/item-notes/${item.orderItemId}`, {
        method: "PUT",
        body: JSON.stringify({ alternatives, notes }),
      });
      setMessage(result.message);
    } catch (err) {
      setError(err.message);
    }
  }

  return (
    <form className="card" onSubmit={handleSubmit}>
      <h2>
        {item.productName} x {item.quantity}
      </h2>
      {alternatives.map((alternative, index) => (
        <div className="filters" key={index}>
          <label>
            Size
            <input
              value={alternative.size ?? ""}
              maxLength="30"
              onChange={(event) =>
                updateAlternative(index, "size", event.target.value)
              }
            />
          </label>
          <label>
            Color
            <input
              value={alternative.color ?? ""}
              maxLength="50"
              onChange={(event) =>
                updateAlternative(index, "color", event.target.value)
              }
            />
          </label>
          <label>
            Note
            <input
              value={alternative.note ?? ""}
              maxLength="200"
              onChange={(event) =>
                updateAlternative(index, "note", event.target.value)
              }
            />
          </label>
          <button
            type="button"
            onClick={() =>
              setAlternatives(alternatives.filter((_, i) => i !== index))
            }
          >
            Remove
          </button>
        </div>
      ))}
      <button
        type="button"
        disabled={alternatives.length >= 5}
        onClick={() => setAlternatives([...alternatives, {}])}
      >
        Add alternative
      </button>
      <label>
        Notes
        <textarea
          value={notes}
          maxLength="500"
          onChange={(event) => setNotes(event.target.value)}
        />
      </label>
      <button type="submit" className="primary">
        Save
      </button>
      {message && <p role="status">{message}</p>}
      {error && (
        <p className="error" role="alert">
          {error}
        </p>
      )}
    </form>
  );
}

export default ItemNoteForm;
