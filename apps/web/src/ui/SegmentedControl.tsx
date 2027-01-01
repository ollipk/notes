import { useId } from 'react';
import { legendClass, segmentClass, segmentGroupClass } from './styles';

interface SegmentedControlProps<T extends string | number> {
  label: string;
  options: readonly T[];
  value: T;
  optionLabel: (option: T) => string;
  isDisabled?: (option: T) => boolean;
  onChange: (option: T) => void;
}

/** A row of mutually exclusive options: radio buttons drawn as segments. */
export function SegmentedControl<T extends string | number>({
  label,
  options,
  value,
  optionLabel,
  isDisabled = () => false,
  onChange,
}: SegmentedControlProps<T>) {
  const name = useId();
  return (
    <fieldset className="flex flex-col gap-1">
      <legend className={legendClass}>{label}</legend>
      <div className={segmentGroupClass}>
        {options.map((option) => (
          <label key={option} className={segmentClass}>
            <input
              type="radio"
              name={name}
              value={option}
              checked={option === value}
              disabled={isDisabled(option)}
              onChange={() => onChange(option)}
              className="sr-only"
            />
            {optionLabel(option)}
          </label>
        ))}
      </div>
    </fieldset>
  );
}
