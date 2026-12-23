'use client';

interface StaysPaginationProps {
  page: number;
  totalPages: number;
  onPageChange: (nextPage: number) => void;
}

export function StaysPagination({ page, totalPages, onPageChange }: StaysPaginationProps) {
  if (totalPages <= 1) return null;
  const pages = Array.from({ length: totalPages }, (_, i) => i + 1);

  return (
    <nav
      aria-label="Pagination"
      className="mt-6 flex flex-wrap items-center justify-center gap-2 border-t border-[var(--color-divider)] pt-5"
    >
      <button
        type="button"
        disabled={page <= 1}
        onClick={() => onPageChange(page - 1)}
        className="min-h-[40px] rounded-lg border border-[var(--color-input-border)] bg-white px-3.5 text-sm font-medium disabled:opacity-40"
      >
        Previous
      </button>

      {pages.map((num) => (
        <button
          key={num}
          type="button"
          onClick={() => onPageChange(num)}
          aria-current={num === page ? 'page' : undefined}
          className={`min-h-[40px] min-w-[40px] rounded-lg border px-3 text-sm font-bold ${
            num === page
              ? 'border-[var(--color-brand-orange)] bg-[var(--color-brand-orange)] text-white'
              : 'border-[var(--color-input-border)] bg-white text-[var(--color-ink)] hover:border-[var(--color-brand-orange)]'
          }`}
        >
          {num}
        </button>
      ))}

      <button
        type="button"
        disabled={page >= totalPages}
        onClick={() => onPageChange(page + 1)}
        className="min-h-[40px] rounded-lg border border-[var(--color-input-border)] bg-white px-3.5 text-sm font-medium disabled:opacity-40"
      >
        Next
      </button>
    </nav>
  );
}
