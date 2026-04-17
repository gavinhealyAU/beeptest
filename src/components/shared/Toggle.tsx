import React from 'react';
import styles from './Toggle.module.css';

interface ToggleProps {
  checked: boolean;
  onChange: (val: boolean) => void;
  label: string;
  description?: string;
  disabled?: boolean;
}

export const Toggle: React.FC<ToggleProps> = ({
  checked,
  onChange,
  label,
  description,
  disabled = false,
}) => {
  const id = React.useId();
  return (
    <label className={[styles.wrapper, disabled ? styles.disabled : ''].join(' ')} htmlFor={id}>
      <div className={styles.labelGroup}>
        <span className={styles.label}>{label}</span>
        {description && <span className={styles.description}>{description}</span>}
      </div>
      <div className={[styles.track, checked ? styles.on : ''].join(' ')}>
        <input
          id={id}
          type="checkbox"
          checked={checked}
          onChange={(e) => onChange(e.target.checked)}
          disabled={disabled}
          className={styles.input}
        />
        <div className={styles.thumb} />
      </div>
    </label>
  );
};
