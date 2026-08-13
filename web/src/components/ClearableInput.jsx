import { useRef } from 'react';

export function ClearableInput({
  value,
  onChange,
  onClear,
  error,
  clearLabel,
  className = '',
  ...props
}) {
  const ref = useRef(null);
  const hasValue = value != null && String(value).length > 0;

  function clear() {
    onClear();
    ref.current?.focus();
  }

  return (
    <div className={`clearable ${hasValue ? 'clearable--filled' : ''}`}>
      <input
        ref={ref}
        value={value}
        onChange={onChange}
        className={`${error ? 'input--error' : ''} ${className}`.trim()}
        {...props}
      />
      {hasValue && (
        <button type="button" className="clearable__btn" onClick={clear} aria-label={clearLabel}>
          <span aria-hidden="true">×</span>
        </button>
      )}
    </div>
  );
}
