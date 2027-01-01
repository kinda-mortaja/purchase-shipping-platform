import { useState } from "react";
import Pagination from "../components/Pagination";
import { usePreferences } from "../context/usePreferences";
import { useData } from "../hooks/useData";
import { request } from "../services/api";

function Notifications() {
  const { t, formatDateTime } = usePreferences();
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
      <h1>{t("notifications")}</h1>
      {(error || updateError) && (
        <p className="error" role="alert">
          {updateError || error}
        </p>
      )}
      {data && data.total === 0 && <p>{t("noNotifications")}</p>}
      {data && data.total > 0 && (
        <>
          <button
            type="button"
            disabled={data.unread === 0}
            onClick={() => markAsRead("/notifications/read-all")}
          >
            {t("markAllAsRead", { count: data.unread })}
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
                  <small>{formatDateTime(notification.createdAt)}</small>
                </div>
                {!notification.isRead && (
                  <button
                    type="button"
                    onClick={() =>
                      markAsRead(`/notifications/${notification._id}/read`)
                    }
                  >
                    {t("markAsRead")}
                  </button>
                )}
              </li>
            ))}
          </ul>
          <Pagination {...data} onChange={setPage} />
        </>
      )}
    </main>
  );
}

export default Notifications;
