import { useState } from "react";
import ActivityLog from "../components/ActivityLog";
import Pagination from "../components/Pagination";
import { useData } from "../hooks/useData";
import { request } from "../services/api";

function Notifications({ user }) {
  const [page, setPage] = useState(1);
  const [updateError, setUpdateError] = useState("");
  const { data, error, reload } = useData(`/notifications?page=${page}`);

  async function markAsRead(path) {
    setUpdateError("");

    try {
      await request(path, { method: "PATCH" });
      reload();
    } catch (err) {
      setUpdateError(err.message);
    }
  }

  return (
    <main className="page">
      <h1>Notifications</h1>
      {(error || updateError) && (
        <p className="error" role="alert">
          {updateError || error}
        </p>
      )}
      {data && data.total === 0 && <p>You have no notifications.</p>}
      {data && data.total > 0 && (
        <>
          <button
            type="button"
            disabled={data.unread === 0}
            onClick={() => markAsRead("/notifications/read-all")}
          >
            Mark all as read ({data.unread})
          </button>
          <ul className="notifications">
            {data.data.map((notification) => (
              <li
                key={notification._id}
                className={notification.isRead ? "" : "unread"}
              >
                <div>
                  <strong>{notification.title}</strong>
                  <p>{notification.message}</p>
                  <small>
                    {new Date(notification.createdAt).toLocaleString("en-GB")}
                  </small>
                </div>
                {!notification.isRead && (
                  <button
                    type="button"
                    onClick={() =>
                      markAsRead(`/notifications/${notification._id}/read`)
                    }
                  >
                    Mark as read
                  </button>
                )}
              </li>
            ))}
          </ul>
          <Pagination {...data} onChange={setPage} />
        </>
      )}
      {user.role !== "customer" && <ActivityLog />}
    </main>
  );
}

export default Notifications;
