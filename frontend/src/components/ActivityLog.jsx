import { useState } from "react";
import Pagination from "./Pagination";
import { useData } from "../hooks/useData";

function ActivityLog() {
  const [page, setPage] = useState(1);
  const { data, error } = useData(`/activity-logs?page=${page}`);

  return (
    <section>
      <h2>Activity log</h2>
      {error && (
        <p className="error" role="alert">
          {error}
        </p>
      )}
      {data && (
        <>
          <div className="table-wrapper">
            <table>
              <thead>
                <tr>
                  <th>Date</th>
                  <th>User</th>
                  <th>Change</th>
                </tr>
              </thead>
              <tbody>
                {data.data.map((log) => (
                  <tr key={log._id}>
                    <td>{new Date(log.createdAt).toLocaleString("en-GB")}</td>
                    <td>{log.userEmail}</td>
                    <td>{log.message}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <Pagination {...data} onChange={setPage} />
        </>
      )}
    </section>
  );
}

export default ActivityLog;
