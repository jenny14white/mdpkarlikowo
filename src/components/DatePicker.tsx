import { useEffect, useLayoutEffect, useId, useRef, useState } from 'react';
import { CalendarDays, ChevronDown, X } from 'lucide-react';
import { Calendar } from './Calendar';
import './DatePicker.css';

export type DatePickerProps = {
  value: Date | null;
  onChange: (date: Date) => void;
  label?: string;
  placeholder?: string;
  disabled?: boolean;
  minDate?: Date;
  maxDate?: Date;
  onClear?: () => void;
  inline?: boolean;
};

export function DatePicker({
  value,
  onChange,
  label,
  placeholder = 'Wybierz datę',
  disabled = false,
  minDate,
  maxDate,
  onClear,
  inline = false,
}: DatePickerProps) {
  const id = useId();
  const containerRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const popoverRef = useRef<HTMLDivElement>(null);
  const [open, setOpen] = useState(false);
  const selected = value && !Number.isNaN(value.getTime()) ? value : null;
  const hasClear = Boolean(onClear && selected);
  const expanded = open && !disabled;

  const close = (restoreFocus = false) => {
    setOpen(false);
    if (restoreFocus) triggerRef.current?.focus();
  };

  useLayoutEffect(() => {
    if (!expanded) return;

    const panel = popoverRef.current;
    const trigger = triggerRef.current;
    if (!panel || !trigger) return;

    const floating = panel as HTMLDivElement & {
      showPopover?: () => void;
      hidePopover?: () => void;
    };
    const nativePopover = typeof floating.showPopover === 'function';

    if (nativePopover) {
      panel.setAttribute('popover', 'manual');
      floating.showPopover?.();
    }

    const position = () => {
      const rect = trigger.getBoundingClientRect();
      const viewport = window.visualViewport;
      const left = viewport?.offsetLeft ?? 0;
      const top = viewport?.offsetTop ?? 0;
      const width = viewport?.width ?? window.innerWidth;
      const height = viewport?.height ?? window.innerHeight;
      const margin = 8;
      const gap = 6;
      const panelWidth = Math.min(340, Math.max(0, width - margin * 2));
      panel.style.width = `${panelWidth}px`;
      const below = Math.max(0, top + height - rect.bottom - gap - margin);
      const above = Math.max(0, rect.top - top - gap - margin);
      const naturalHeight = panel.scrollHeight + 2;
      const upward = below < naturalHeight && above > below;
      const available = upward ? above : below;
      panel.style.maxHeight = `${available}px`;
      const panelHeight = panel.getBoundingClientRect().height;
      panel.style.left = `${Math.max(
        left + margin,
        Math.min(rect.left, left + width - panelWidth - margin)
      )}px`;
      panel.style.top = `${
        upward ? rect.top - gap - panelHeight : rect.bottom + gap
      }px`;
    };

    position();
    const observer = new ResizeObserver(position);
    observer.observe(trigger);
    const calendar = panel.firstElementChild;
    if (calendar) observer.observe(calendar);
    window.addEventListener('resize', position);
    window.addEventListener('scroll', position, true);
    window.visualViewport?.addEventListener('resize', position);
    window.visualViewport?.addEventListener('scroll', position);

    return () => {
      observer.disconnect();
      window.removeEventListener('resize', position);
      window.removeEventListener('scroll', position, true);
      window.visualViewport?.removeEventListener('resize', position);
      window.visualViewport?.removeEventListener('scroll', position);
      if (nativePopover && panel.matches(':popover-open'))
        floating.hidePopover?.();
    };
  }, [expanded]);

  useEffect(() => {
    if (!expanded) return;

    const handleOutside = (event: PointerEvent) => {
      if (
        event.target instanceof Node &&
        !containerRef.current?.contains(event.target)
      ) {
        setOpen(false);
      }
    };

    document.addEventListener('pointerdown', handleOutside);
    return () => document.removeEventListener('pointerdown', handleOutside);
  }, [expanded]);

  useEffect(() => {
    if (disabled) setOpen(false);
  }, [disabled]);

  return (
    <div
      ref={containerRef}
      className={[
        'date-picker',
        expanded ? 'date-picker-open' : '',
        inline ? 'date-picker-inline' : '',
        hasClear ? 'date-picker-clearable' : '',
        disabled ? 'date-picker-disabled' : '',
      ]
        .filter(Boolean)
        .join(' ')}
      onKeyDown={(event) => {
        if (event.key === 'Escape' && expanded) {
          event.preventDefault();
          event.stopPropagation();
          close(true);
        }
      }}
      onBlur={(event) => {
        if (
          event.relatedTarget instanceof Node &&
          !containerRef.current?.contains(event.relatedTarget)
        ) {
          close();
        }
      }}
    >
      {label && (
        <label
          id={`${id}-label`}
          htmlFor={`${id}-trigger`}
          className="date-picker-label"
        >
          {label}
        </label>
      )}

      <button
        ref={triggerRef}
        id={`${id}-trigger`}
        type="button"
        className="date-picker-trigger"
        aria-labelledby={label ? `${id}-label ${id}-value` : undefined}
        aria-expanded={expanded}
        aria-haspopup="dialog"
        aria-controls={expanded ? `${id}-calendar` : undefined}
        disabled={disabled}
        onClick={() => setOpen((previous) => !previous)}
      >
        <CalendarDays size={16} aria-hidden="true" />
        <span
          id={`${id}-value`}
          className={
            selected
              ? 'date-picker-value'
              : 'date-picker-value date-picker-placeholder'
          }
        >
          {selected ? selected.toLocaleDateString('pl-PL') : placeholder}
        </span>
        <ChevronDown
          size={16}
          className="date-picker-chevron"
          aria-hidden="true"
        />
      </button>

      {hasClear && (
        <button
          type="button"
          className="date-picker-clear"
          aria-label={label ? `Wyczyść: ${label}` : 'Wyczyść datę'}
          title="Wyczyść datę"
          disabled={disabled}
          onClick={() => {
            onClear?.();
            close(true);
          }}
        >
          <X size={15} aria-hidden="true" />
        </button>
      )}

      {expanded && (
        <div
          ref={popoverRef}
          id={`${id}-calendar`}
          className="date-popover"
          role="dialog"
          aria-label={label ? `Wybierz: ${label}` : 'Wybierz datę'}
        >
          <Calendar
            compact
            selectedDate={selected}
            minDate={minDate}
            maxDate={maxDate}
            onSelect={(date) => {
              if (disabled) return;
              onChange(date);
              close(true);
            }}
          />
        </div>
      )}
    </div>
  );
}
