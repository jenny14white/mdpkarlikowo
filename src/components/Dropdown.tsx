import {
  useEffect,
  useId,
  useLayoutEffect,
  useRef,
  useState,
  type KeyboardEvent,
} from 'react';

import { Check, ChevronDown } from 'lucide-react';

import './Dropdown.css';

export type DropdownOption = {
  value: string;
  label: string;
};

export type DropdownProps = {
  label: string;
  value: string;
  options: DropdownOption[];
  onChange: (value: string) => void;
  disabled?: boolean;
  placeholder?: string;
};

export function Dropdown({
  label,
  value,
  options,
  onChange,
  disabled = false,
  placeholder = 'Wybierz opcję',
}: DropdownProps) {
  const id = useId();

  const containerRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);
  const optionRefs = useRef<(HTMLDivElement | null)[]>([]);

  const [open, setOpen] = useState(false);
  const [activeIndex, setActiveIndex] = useState(-1);
  const [openUpward, setOpenUpward] = useState(false);

  const selectedIndex = options.findIndex((option) => option.value === value);

  const selectedOption = options[selectedIndex];

  const expanded = open && !disabled && options.length > 0;

  const close = () => {
    setOpen(false);
    setActiveIndex(-1);
  };

  const openMenu = (index = selectedIndex) => {
    if (disabled || options.length === 0) return;

    const rect = triggerRef.current?.getBoundingClientRect();

    if (rect) {
      const spaceBelow = window.innerHeight - rect.bottom;
      const spaceAbove = rect.top;

      const menuHeight = Math.min(options.length * 40 + 12, 280);

      setOpenUpward(spaceBelow < menuHeight && spaceAbove > spaceBelow);
    }

    setActiveIndex(Math.max(0, Math.min(index, options.length - 1)));

    setOpen(true);
  };

  const selectOption = (option: DropdownOption) => {
    if (disabled) return;

    close();

    if (option.value !== value) {
      onChange(option.value);
    }

    triggerRef.current?.focus({ preventScroll: true });
  };

  useEffect(() => {
    if (!expanded) return;

    const handleOutside = (event: PointerEvent) => {
      if (
        event.target instanceof Node &&
        !containerRef.current?.contains(event.target)
      ) {
        setOpen(false);
        setActiveIndex(-1);
      }
    };

    document.addEventListener('pointerdown', handleOutside);

    return () => {
      document.removeEventListener('pointerdown', handleOutside);
    };
  }, [expanded]);

  useLayoutEffect(() => {
    if (!expanded) return;

    const menu = menuRef.current;
    const trigger = triggerRef.current;

    if (!menu || !trigger || typeof menu.showPopover !== 'function') return;

    menu.setAttribute('popover', 'manual');
    menu.classList.add('dropdown-menu-floating');
    menu.style.visibility = 'hidden';

    try {
      menu.showPopover();
    } catch {
      menu.removeAttribute('popover');
      menu.classList.remove('dropdown-menu-floating');
      menu.style.visibility = '';
      return;
    }

    const place = () => {
      const rect = trigger.getBoundingClientRect();
      const viewportWidth = document.documentElement.clientWidth;
      const viewportHeight = window.innerHeight;
      const padding = 8;
      const gap = 6;

      if (
        rect.width <= 0 ||
        rect.height <= 0 ||
        rect.bottom <= 0 ||
        rect.top >= viewportHeight ||
        rect.right <= 0 ||
        rect.left >= viewportWidth
      ) {
        setOpen(false);
        setActiveIndex(-1);
        return;
      }

      const width = Math.min(
        rect.width,
        Math.max(0, viewportWidth - padding * 2)
      );
      const left = Math.max(
        padding,
        Math.min(rect.left, viewportWidth - padding - width)
      );
      const below = Math.max(0, viewportHeight - rect.bottom - gap - padding);
      const above = Math.max(0, rect.top - gap - padding);

      menu.style.width = `${width}px`;
      menu.style.left = `${left}px`;
      const desired = Math.min(280, menu.scrollHeight + 2);
      const upward = below < desired && above > below;
      menu.style.maxHeight = `${Math.min(280, upward ? above : below)}px`;
      const menuHeight = menu.offsetHeight;
      const top = upward ? rect.top - gap - menuHeight : rect.bottom + gap;
      menu.style.top = `${Math.max(padding, top)}px`;
      menu.classList.toggle('dropdown-menu-floating-upward', upward);
      menu.style.visibility = 'visible';
    };

    const handleScroll = (event: Event) => {
      if (event.target instanceof Node && menu.contains(event.target)) return;
      place();
    };

    place();
    window.addEventListener('resize', place);
    window.addEventListener('scroll', handleScroll, true);

    const observer =
      typeof ResizeObserver === 'function' ? new ResizeObserver(place) : null;
    observer?.observe(trigger);

    const visibilityObserver =
      typeof IntersectionObserver === 'function'
        ? new IntersectionObserver(([entry]) => {
            if (entry && !entry.isIntersecting) {
              setOpen(false);
              setActiveIndex(-1);
            }
          })
        : null;
    visibilityObserver?.observe(trigger);

    return () => {
      visibilityObserver?.disconnect();
      observer?.disconnect();
      window.removeEventListener('resize', place);
      window.removeEventListener('scroll', handleScroll, true);
      try {
        if (menu.matches(':popover-open')) menu.hidePopover();
      } catch {
        menu.removeAttribute('popover');
      }
      menu.removeAttribute('popover');
      menu.classList.remove(
        'dropdown-menu-floating',
        'dropdown-menu-floating-upward'
      );
      menu.removeAttribute('style');
    };
  }, [expanded, options.length]);

  useEffect(() => {
    if (!expanded || activeIndex < 0) return;

    const menu = menuRef.current;
    const option = optionRefs.current[activeIndex];
    if (!menu || !option) return;

    const menuRect = menu.getBoundingClientRect();
    const optionRect = option.getBoundingClientRect();

    if (optionRect.top < menuRect.top + 5) {
      menu.scrollTop += optionRect.top - menuRect.top - 5;
    } else if (optionRect.bottom > menuRect.bottom - 5) {
      menu.scrollTop += optionRect.bottom - menuRect.bottom + 5;
    }
  }, [expanded, activeIndex]);

  useEffect(() => {
    if (disabled || options.length === 0) {
      setOpen(false);
      setActiveIndex(-1);
    }
  }, [disabled, options.length]);

  const handleKeyDown = (event: KeyboardEvent<HTMLButtonElement>) => {
    if (disabled || options.length === 0) return;

    switch (event.key) {
      case 'ArrowDown':
        event.preventDefault();

        if (!expanded) {
          openMenu(selectedIndex);
        } else {
          setActiveIndex((previous) =>
            Math.min(previous + 1, options.length - 1)
          );
        }

        break;

      case 'ArrowUp':
        event.preventDefault();

        if (!expanded) {
          openMenu(selectedIndex >= 0 ? selectedIndex : options.length - 1);
        } else {
          setActiveIndex((previous) => Math.max(previous - 1, 0));
        }

        break;

      case 'Home':
        event.preventDefault();

        if (!expanded) openMenu(0);
        else setActiveIndex(0);

        break;

      case 'End':
        event.preventDefault();

        if (!expanded) openMenu(options.length - 1);
        else setActiveIndex(options.length - 1);

        break;

      case 'Enter':
      case ' ':
        event.preventDefault();

        if (!expanded) {
          openMenu();
        } else if (options[activeIndex]) {
          selectOption(options[activeIndex]);
        }

        break;

      case 'Escape':
        if (expanded) {
          event.preventDefault();
          event.stopPropagation();
          close();
        }

        break;

      case 'Tab':
        close();
        break;

      default:
        if (
          event.key.length === 1 &&
          !event.ctrlKey &&
          !event.altKey &&
          !event.metaKey
        ) {
          const character = event.key.toLocaleLowerCase('pl');

          const index = options.findIndex((option) =>
            option.label.toLocaleLowerCase('pl').startsWith(character)
          );

          if (index >= 0) {
            event.preventDefault();

            if (!expanded) openMenu(index);
            else setActiveIndex(index);
          }
        }
    }
  };

  return (
    <div
      ref={containerRef}
      className={[
        'dropdown',
        expanded ? 'dropdown-open' : '',
        disabled ? 'dropdown-disabled' : '',
        openUpward ? 'dropdown-upward' : '',
      ]
        .filter(Boolean)
        .join(' ')}
    >
      <span
        id={`${id}-label`}
        className="dropdown-label"
        onClick={() => triggerRef.current?.focus()}
      >
        {label}
      </span>

      <div className="dropdown-control">
        <button
          ref={triggerRef}
          id={`${id}-trigger`}
          type="button"
          role="combobox"
          className="dropdown-trigger"
          disabled={disabled || options.length === 0}
          aria-labelledby={`${id}-label`}
          aria-haspopup="listbox"
          aria-expanded={expanded}
          aria-controls={expanded ? `${id}-listbox` : undefined}
          aria-activedescendant={
            expanded && options[activeIndex]
              ? `${id}-option-${activeIndex}`
              : undefined
          }
          onClick={() => {
            if (expanded) close();
            else openMenu();
          }}
          onKeyDown={handleKeyDown}
          onBlur={close}
        >
          <span
            className={
              selectedOption
                ? 'dropdown-value'
                : 'dropdown-value dropdown-placeholder'
            }
          >
            {selectedOption?.label ?? placeholder}
          </span>

          <ChevronDown
            size={16}
            strokeWidth={2}
            className="dropdown-chevron"
            aria-hidden="true"
          />
        </button>

        {expanded && (
          <div
            ref={menuRef}
            id={`${id}-listbox`}
            className="dropdown-menu"
            role="listbox"
            aria-labelledby={`${id}-label`}
          >
            {options.map((option, index) => {
              const selected = option.value === value;
              const active = index === activeIndex;

              return (
                <div
                  ref={(element) => {
                    optionRefs.current[index] = element;
                  }}
                  key={option.value}
                  id={`${id}-option-${index}`}
                  role="option"
                  aria-selected={selected}
                  className={[
                    'dropdown-option',
                    selected ? 'dropdown-option-selected' : '',
                    active ? 'dropdown-option-active' : '',
                  ]
                    .filter(Boolean)
                    .join(' ')}
                  onPointerMove={(event) => {
                    if (event.pointerType !== 'touch') setActiveIndex(index);
                  }}
                  onMouseDown={(event) => event.preventDefault()}
                  onClick={() => selectOption(option)}
                >
                  <span className="dropdown-option-label">{option.label}</span>

                  {selected && (
                    <Check
                      size={16}
                      strokeWidth={2.5}
                      className="dropdown-check"
                      aria-hidden="true"
                    />
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}

export default Dropdown;
