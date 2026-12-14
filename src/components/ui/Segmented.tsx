/** Switch dua pilihan dengan penanda yang bergeser. */
interface Props<T extends string> {
  label: string;
  options: readonly [{ value: T; label: string }, { value: T; label: string }];
  value: T;
  onChange: (v: T) => void;
  disabled?: boolean;
  className?: string;
}

export default function Segmented<T extends string>({ label, options, value, onChange, disabled, className = '' }: Props<T>) {
  return (
    <div className={`segmented ${className}`} role="group" aria-label={label} data-side={value === options[0].value ? 'left' : 'right'}>
      <span className="segmented-thumb" aria-hidden />
      {options.map((o) => (
        <button key={o.value} type="button" disabled={disabled} aria-pressed={o.value === value} onClick={() => onChange(o.value)}>
          {o.label}
        </button>
      ))}
    </div>
  );
}
