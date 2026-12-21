import React from 'react';

const STATUS_CONFIG = {
  online: {
    colorClass: 'bg-emerald-500 shadow-[0_0_6px_rgba(16,185,129,0.65)]',
    label: 'Aktywny (zalogowany)',
  },
  away: {
    colorClass: 'bg-yellow-400 shadow-[0_0_6px_rgba(250,204,21,0.55)]',
    label: 'Zalogowany (nieaktywny)',
  },
  offline: {
    colorClass: 'bg-slate-500',
    label: 'Nieaktywny / niezalogowany',
  },
};

export default function StatusDot({ status = 'offline', size = 'sm', className = '' }) {
  const cfg = STATUS_CONFIG[status] || STATUS_CONFIG.offline;
  const sizeClass = size === 'md' ? 'w-3 h-3' : 'w-2.5 h-2.5';

  return (
    <span
      title={cfg.label}
      aria-label={cfg.label}
      className={`inline-block rounded-full shrink-0 ${sizeClass
} ${cfg.colorClass
} ${className
}`}
    />
  );
}
