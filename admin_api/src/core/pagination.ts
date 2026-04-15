export interface PaginationParams {
  page: number;
  pageSize: number;
  offset: number;
}

export function getPagination(pageRaw?: unknown, pageSizeRaw?: unknown, maxPageSize = 100): PaginationParams {
  const parsedPage = Number(pageRaw);
  const parsedPageSize = Number(pageSizeRaw);

  const page = Number.isFinite(parsedPage) && parsedPage > 0 ? Math.floor(parsedPage) : 1;
  const pageSizeCandidate = Number.isFinite(parsedPageSize) && parsedPageSize > 0 ? Math.floor(parsedPageSize) : 20;
  const pageSize = Math.min(pageSizeCandidate, maxPageSize);
  const offset = (page - 1) * pageSize;

  return { page, pageSize, offset };
}
