const API_URL = import.meta.env.VITE_API_URL ?? "http://localhost:3000";

export async function request(path, options = {}) {
  const token = localStorage.getItem("accessToken");
  const headers = {
    "Content-Type": "application/json",
    ...(options.headers ?? {}),
  };

  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }

  const response = await fetch(`${API_URL}${path}`, {
    ...options,
    headers,
  });

  const contentType = response.headers.get("content-type") ?? "";
  const data = contentType.includes("application/json")
    ? await response.json()
    : await response.text();

  if (!response.ok) {
    const message =
      typeof data === "object" && data !== null && "message" in data
        ? [data.message].flat().join(", ")
        : response.statusText || "Request failed";
    const error = new Error(message);
    error.status = response.status;
    throw error;
  }

  return data;
}
