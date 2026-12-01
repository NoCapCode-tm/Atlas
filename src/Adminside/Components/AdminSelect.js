import React, { useEffect, useMemo, useRef, useState } from "react";
import { Check, ChevronDown, Search } from "lucide-react";
import styles from "../CSS/AdminSelect.module.css";

/**
 * Reusable accessible dark-glass dropdown replacing unstyled browser <select> elements.
 * Supports string or { label, value, description? } options and optional inline search.
 */
const AdminSelect = ({
  options = [],
  value,
  onChange,
  placeholder = "Select...",
  searchable = false,
  searchPlaceholder = "Filter options...",
  disabled = false,
  label,
  required = false,
  className = "",
  size = "md",
}) => {
  const [open, setOpen] = useState(false);
  const [dropUp, setDropUp] = useState(false);
  const [query, setQuery] = useState("");
  const rootRef = useRef(null);
  const searchRef = useRef(null);

  const normalizedOptions = useMemo(
    () =>
      options.map((opt) =>
        typeof opt === "object" && opt !== null
          ? {
              label: String(opt.label ?? opt.value ?? ""),
              value: opt.value ?? "",
              description: opt.description || "",
            }
          : { label: String(opt), value: opt, description: "" }
      ),
    [options]
  );

  const selectedOption = useMemo(
    () =>
      normalizedOptions.find((opt) => String(opt.value) === String(value)) || null,
    [normalizedOptions, value]
  );

  const shouldShowSearch = searchable || normalizedOptions.length > 7;

  const visibleOptions = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return normalizedOptions;
    return normalizedOptions.filter(
      (opt) =>
        opt.label.toLowerCase().includes(q) ||
        opt.description.toLowerCase().includes(q)
    );
  }, [normalizedOptions, query]);

  useEffect(() => {
    if (!open) {
      setQuery("");
      return;
    }

    const handleClickOutside = (e) => {
      if (rootRef.current && !rootRef.current.contains(e.target)) {
        setOpen(false);
      }
    };
    const handleEsc = (e) => {
      if (e.key === "Escape") setOpen(false);
    };

    document.addEventListener("mousedown", handleClickOutside);
    window.addEventListener("keydown", handleEsc);

    if (shouldShowSearch) {
      setTimeout(() => searchRef.current?.focus(), 20);
    }

    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
      window.removeEventListener("keydown", handleEsc);
    };
  }, [open, shouldShowSearch]);

  const handleSelect = (opt) => {
    onChange?.(opt.value);
    setOpen(false);
  };

  return (
    <div
      className={`${styles.wrapper} ${className}`}
      ref={rootRef}
    >
      {label && (
        <label className={styles.fieldLabel}>
          {label} {required && <span className={styles.req}>*</span>}
        </label>
      )}

      <button
        type="button"
        disabled={disabled}
        className={`${styles.trigger} ${styles[size] || ""} ${
          open ? styles.triggerOpen : ""
        }`}
        onClick={() => {
          if (disabled) return;
          if (!open && rootRef.current) {
            const rect = rootRef.current.getBoundingClientRect();
            const spaceBelow = window.innerHeight - rect.bottom;
            setDropUp(spaceBelow < 240 && rect.top > spaceBelow);
          }
          setOpen((prev) => !prev);
        }}
        aria-expanded={open}
        aria-haspopup="listbox"
      >
        <span
          className={
            selectedOption ? styles.valueText : styles.placeholderText
          }
        >
          {selectedOption ? selectedOption.label : placeholder}
        </span>
        <ChevronDown
          size={16}
          className={`${styles.chevron} ${open ? styles.chevronRotated : ""}`}
        />
      </button>

      {open && (
        <div
          className={`${styles.menu} ${dropUp ? styles.menuUp : ""}`}
          role="listbox"
        >
          {shouldShowSearch && (
            <div className={styles.searchWrap}>
              <Search size={14} className={styles.searchIcon} />
              <input
                ref={searchRef}
                type="text"
                className={styles.searchInput}
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder={searchPlaceholder}
                onClick={(e) => e.stopPropagation()}
              />
            </div>
          )}

          <div className={styles.optionList}>
            {visibleOptions.length === 0 ? (
              <div className={styles.emptyOption}>No matching options</div>
            ) : (
              visibleOptions.map((opt, idx) => {
                const isSelected = String(opt.value) === String(value);
                return (
                  <button
                    type="button"
                    key={`${String(opt.value)}-${idx}`}
                    role="option"
                    aria-selected={isSelected}
                    className={`${styles.option} ${
                      isSelected ? styles.optionSelected : ""
                    }`}
                    onClick={() => handleSelect(opt)}
                  >
                    <div className={styles.optionTextWrap}>
                      <span className={styles.optionLabel}>{opt.label}</span>
                      {opt.description && (
                        <span className={styles.optionDesc}>
                          {opt.description}
                        </span>
                      )}
                    </div>
                    {isSelected && <Check size={15} className={styles.checkIcon} />}
                  </button>
                );
              })
            )}
          </div>
        </div>
      )}
    </div>
  );
};

export default AdminSelect;
