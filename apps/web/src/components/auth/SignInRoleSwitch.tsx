'use client';

export type SignInRoleChoice = 'GUEST' | 'OWNER' | 'ADMIN';

export function SignInRoleSwitch({
  value,
  onChange,
}: {
  value: SignInRoleChoice;
  onChange: (role: SignInRoleChoice) => void;
}) {
  return (
    <div className="mb-4">
      <span className="mb-1.5 block text-xs font-bold uppercase tracking-wide text-[var(--color-ink-muted)]">
        Sign in as
      </span>
      <div className="grid grid-cols-3 gap-1.5 rounded-lg bg-white p-1" role="group" aria-label="Sign in as">
        {(
          [
            ['GUEST', 'Guest'],
            ['OWNER', 'Owner'],
            ['ADMIN', 'Admin'],
          ] as const
        ).map(([roleKey, label]) => (
          <button
            key={roleKey}
            type="button"
            aria-pressed={value === roleKey}
            onClick={() => onChange(roleKey)}
            className={`min-h-[38px] rounded-md text-xs font-semibold ${
              value === roleKey
                ? 'bg-[var(--color-dark-panel)] text-white'
                : 'text-[var(--color-ink)] hover:bg-[var(--color-cream-page)]'
            }`}
          >
            {label}
          </button>
        ))}
      </div>
    </div>
  );
}
