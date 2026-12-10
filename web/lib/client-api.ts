export class ApiError extends Error {
  constructor(message: string, readonly status: number, readonly code: string) {
    super(message);
  }
}

export async function post<T>(operation: string, body: object = {}): Promise<T> {
  const response = await fetch("/api/" + operation, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
    cache: "no-store",
  });
  const result = await response.json();
  if (!response.ok) throw new ApiError(result.mesaj, response.status, result.hata);
  return result;
}

export function errorLabel(error: unknown) {
  return error instanceof ApiError ? error.message : "Bağlantı kurulamadı. Tekrar deneyin.";
}
