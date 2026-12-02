import { useEffect, useState } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';

/**
 * Hook de pagination réutilisable pour toute liste ou tableau.
 */
export function usePagination(items, pageSize = 10) {
  const [page, setPage] = useState(1);
  const totalItems = items.length;
  const totalPages = Math.max(1, Math.ceil(totalItems / pageSize));

  useEffect(() => {
    if (page > totalPages) {
      setPage(totalPages);
    }
  }, [page, totalPages]);

  const startIndex = (page - 1) * pageSize;
  const pagedItems = items.slice(startIndex, startIndex + pageSize);

  return {
    page,
    setPage,
    totalPages,
    totalItems,
    pageSize,
    pagedItems,
  };
}

/**
 * Barre de pagination compacte en Tailwind CSS (masquée si <= 1 page).
 */
export default function Pagination({ page, totalPages, totalItems, onPageChange }) {
  if (totalPages <= 1) return null;

  return (
    <div className="flex items-center justify-between flex-wrap gap-2 mt-3 pt-3 border-t border-theme text-xs text-muted">
      <span>
        Page <strong className="text-main">{page}</strong> / {totalPages} ({totalItems} éléments)
      </span>
      <div className="flex items-center gap-1.5">
        <button
          type="button"
          className="btn btn-outline px-2.5 py-1 text-xs inline-flex items-center gap-1 disabled:opacity-40"
          disabled={page <= 1}
          onClick={() => onPageChange(page - 1)}
        >
          <ChevronLeft size={13} /> Préc.
        </button>
        <button
          type="button"
          className="btn btn-outline px-2.5 py-1 text-xs inline-flex items-center gap-1 disabled:opacity-40"
          disabled={page >= totalPages}
          onClick={() => onPageChange(page + 1)}
        >
          Suiv. <ChevronRight size={13} />
        </button>
      </div>
    </div>
  );
}
