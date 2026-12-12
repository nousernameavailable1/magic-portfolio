export const PAGE_SIZE = 25;
export function listQuery(params: URLSearchParams) {
  const page = Number(params.get("page")) || 1;
  return {
    search: (params.get("q") ?? "").trim().slice(0, 160),
    offset: (Number.isSafeInteger(page) && page > 0 && page <= 1000000 ? page - 1 : 0) * PAGE_SIZE,
    limit: PAGE_SIZE,
  };
}
