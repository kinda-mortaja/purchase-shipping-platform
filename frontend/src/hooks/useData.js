import { useEffect, useState } from "react";
import { request } from "../services/api";

export function useData(path) {
  const [data, setData] = useState(null);
  const [error, setError] = useState("");
  const [version, setVersion] = useState(0);

  useEffect(() => {
    if (!path) {
      return;
    }

    const controller = new AbortController();

    request(path, { signal: controller.signal })
      .then((result) => {
        setData(result);
        setError("");
      })
      .catch((err) => {
        if (err.name !== "AbortError") {
          setError(err.message);
        }
      });

    return () => controller.abort();
  }, [path, version]);

  return { data, error, reload: () => setVersion(version + 1) };
}
