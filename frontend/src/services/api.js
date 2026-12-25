const API_URL = import.meta.env.VITE_API_URL ?? "http://localhost:3000";

export async function request(path, options = {}) {
  const response = await fetch(`${API_URL}${path}`, {
    ...options,
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${localStorage.getItem("accessToken")}`,
    },
  });
  const data = await response.json();

  if (!response.ok) {
    throw new Error([data.message].flat().join(", "));
  }

  return data;
}
