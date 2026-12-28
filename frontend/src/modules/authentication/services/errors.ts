export function authError(
  error: unknown,
  fallback = "Không thể thực hiện. Vui lòng thử lại.",
): string {
  const e = error as {
    response?: {
      status?: number;
      data?: { message?: string; errors?: Record<string, string[]> };
    };
  };
  const errors = e.response?.data?.errors;
  return errors
    ? Object.values(errors).flat().join(" ")
    : e.response?.data?.message ||
        (e.response?.status === 429
          ? "Bạn đã thử quá nhiều lần. Vui lòng chờ rồi thử lại."
          : fallback);
}
