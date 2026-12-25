// ============================================================
// SHARED EDITOR RAIL UI PRIMITIVES
// Consistent original editor chrome (#ffffff, #f8fafc, #eff6ff, #2563eb)
// Reused across Header, Footer, PDP, Pages, and Design Left/Right Rails
// ============================================================

import React, { useState, useRef, useEffect } from 'react';
import {
  ChevronRight,
  ChevronDown,
  ArrowLeft,
  PlusCircle,
  GripVertical,
  Eye,
  EyeOff,
  Copy,
  Trash2,
  Lock,
  MoreVertical,
  ArrowUp,
  ArrowDown,
} from 'lucide-react';

export const EDITOR_CHROME_COLORS = {
  accent: '#2563eb',
  accentDark: '#1d4ed8',
  accentTint: '#eff6ff',
  accentBorder: '#bfdbfe',
  textPrimary: '#0f172a',
  textSecondary: '#334155',
  textMuted: '#64748b',
  border: '#e2e8f0',
  inputBorder: '#cbd5e1',
  surfaceSubtle: '#f8fafc',
  white: '#ffffff',
  danger: '#ef4444',
} as const;

export const railInputStyle: React.CSSProperties = {
  boxSizing: 'border-box',
  width: '100%',
  minWidth: 0,
  minHeight: '38px',
  padding: '8px 12px',
  border: `1px solid ${EDITOR_CHROME_COLORS.inputBorder}`,
  borderRadius: '6px',
  color: EDITOR_CHROME_COLORS.textPrimary,
  backgroundColor: EDITOR_CHROME_COLORS.white,
  fontSize: '13.5px',
  outline: 'none',
};

export const railSelectStyle: React.CSSProperties = {
  ...railInputStyle,
  cursor: 'pointer',
};

export const railLabelStyle: React.CSSProperties = {
  fontSize: '13px',
  fontWeight: 600,
  color: '#1e293b',
  lineHeight: 1.3,
};

export const railFieldGroupStyle: React.CSSProperties = {
  display: 'flex',
  flexDirection: 'column',
  gap: '6px',
};

export const railStreamStyle: React.CSSProperties = {
  display: 'flex',
  flexDirection: 'column',
  gap: '18px',
  padding: '20px 18px',
};

export const RailSectionLabel: React.FC<{ title: string; count?: number; right?: React.ReactNode }> = ({
  title,
  count,
  right,
}) => (
  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '8px', paddingTop: '4px' }}>
    <span
      style={{
        fontSize: '11px',
        fontWeight: 700,
        color: EDITOR_CHROME_COLORS.textMuted,
        letterSpacing: '0.06em',
        textTransform: 'uppercase',
      }}
    >
      {title}
      {typeof count === 'number' ? ` (${count})` : ''}
    </span>
    {right}
  </div>
);

export const RailRangeSlider: React.FC<{
  label: string;
  value: number;
  min: number;
  max: number;
  step?: number;
  unit?: string;
  onChange: (val: number) => void;
}> = ({ label, value, min, max, step = 1, unit = 'px', onChange }) => (
  <div style={railFieldGroupStyle}>
    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
      <span style={railLabelStyle}>{label}</span>
      <span style={{ fontSize: '12px', fontWeight: 600, color: EDITOR_CHROME_COLORS.accent, fontVariantNumeric: 'tabular-nums' }}>
        {value}{unit}
      </span>
    </div>
    <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
      <input
        type="range"
        min={min}
        max={max}
        step={step}
        value={Math.max(min, Math.min(max, Number(value) || 0))}
        onChange={(e) => onChange(Number(e.target.value))}
        style={{ flex: 1, minWidth: 0, accentColor: EDITOR_CHROME_COLORS.accent, cursor: 'pointer' }}
      />
      <input
        type="number"
        min={min}
        max={max}
        step={step}
        value={value}
        onChange={(e) => onChange(Math.max(min, Math.min(max, Number(e.target.value) || 0)))}
        aria-label={`${label} numeric`}
        style={{ ...railInputStyle, width: '68px', minHeight: '32px', padding: '4px 8px', fontSize: '12px', textAlign: 'center', flexShrink: 0 }}
      />
    </div>
  </div>
);

export const RailActionButton: React.FC<{
  label: string;
  icon?: React.ReactNode;
  variant?: 'primary' | 'secondary' | 'danger';
  onClick: () => void;
  disabled?: boolean;
}> = ({ label, icon, variant = 'secondary', onClick, disabled = false }) => {
  const palette =
    variant === 'primary'
      ? { bg: EDITOR_CHROME_COLORS.accentTint, color: EDITOR_CHROME_COLORS.accentDark, border: `1px solid ${EDITOR_CHROME_COLORS.accent}` }
      : variant === 'danger'
      ? { bg: '#fee2e2', color: '#dc2626', border: 'none' }
      : { bg: EDITOR_CHROME_COLORS.white, color: '#334155', border: `1px solid ${EDITOR_CHROME_COLORS.inputBorder}` };

  return (
    <button
      type="button"
      disabled={disabled}
      onClick={onClick}
      style={{
        width: '100%',
        padding: '10px 14px',
        borderRadius: '6px',
        border: palette.border,
        backgroundColor: palette.bg,
        color: palette.color,
        fontSize: '13px',
        fontWeight: 600,
        cursor: disabled ? 'not-allowed' : 'pointer',
        opacity: disabled ? 0.55 : 1,
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        gap: '6px',
        transition: 'all 0.12s ease',
      }}
    >
      {icon}
      <span>{label}</span>
    </button>
  );
};

export interface RailPanelHeaderProps {
  title: string;
  subtitle?: string;
  icon?: React.ReactNode;
  onBack?: () => void;
  onClose?: () => void;
  backTitle?: string;
  actions?: React.ReactNode;
}

export const RailPanelHeader: React.FC<RailPanelHeaderProps> = ({
  title,
  subtitle,
  icon,
  onBack,
  onClose,
  backTitle = 'Back',
  actions,
}) => (
  <div
    style={{
      padding: '14px 18px',
      borderBottom: `1px solid ${EDITOR_CHROME_COLORS.border}`,
      backgroundColor: EDITOR_CHROME_COLORS.white,
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'space-between',
      gap: '8px',
      flexShrink: 0,
      minHeight: '54px',
      boxSizing: 'border-box',
    }}
  >
    <div style={{ display: 'flex', alignItems: 'center', gap: '8px', minWidth: 0, flex: 1 }}>
      {onBack ? (
        <button
          type="button"
          onClick={onBack}
          title={backTitle}
          style={{
            width: '28px',
            height: '28px',
            borderRadius: '6px',
            border: `1px solid ${EDITOR_CHROME_COLORS.border}`,
            backgroundColor: EDITOR_CHROME_COLORS.surfaceSubtle,
            color: EDITOR_CHROME_COLORS.textSecondary,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            cursor: 'pointer',
            flexShrink: 0,
          }}
        >
          <ArrowLeft size={15} />
        </button>
      ) : onClose ? (
        <button
          type="button"
          onClick={onClose}
          title="Collapse sidebar"
          style={{
            width: '28px',
            height: '28px',
            borderRadius: '6px',
            border: 'none',
            backgroundColor: 'transparent',
            color: EDITOR_CHROME_COLORS.textMuted,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            cursor: 'pointer',
            flexShrink: 0,
          }}
        >
          <ChevronRight size={20} />
        </button>
      ) : null}

      {icon && (
        <span style={{ color: EDITOR_CHROME_COLORS.accent, display: 'inline-flex', flexShrink: 0 }}>
          {icon}
        </span>
      )}

      <div style={{ minWidth: 0 }}>
        <div
          style={{
            fontSize: '15px',
            fontWeight: 600,
            color: EDITOR_CHROME_COLORS.textPrimary,
            overflow: 'hidden',
            textOverflow: 'ellipsis',
            whiteSpace: 'nowrap',
            lineHeight: 1.25,
          }}
        >
          {title}
        </div>
        {subtitle && (
          <div style={{ fontSize: '11px', color: EDITOR_CHROME_COLORS.textMuted, marginTop: '2px' }}>
            {subtitle}
          </div>
        )}
      </div>
    </div>

    {actions && (
      <div style={{ display: 'flex', alignItems: 'center', gap: '4px', flexShrink: 0 }}>
        {actions}
      </div>
    )}
  </div>
);

export const RailCollapsibleSection: React.FC<{
  title: string;
  defaultOpen?: boolean;
  children: React.ReactNode;
}> = ({ title, defaultOpen = true, children }) => {
  const [open, setOpen] = useState(defaultOpen);
  return (
    <div style={{ display: 'flex', flexDirection: 'column' }}>
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        style={{
          width: '100%',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          padding: '10px 18px',
          backgroundColor: EDITOR_CHROME_COLORS.white,
          border: 'none',
          cursor: 'pointer',
          textAlign: 'left',
        }}
      >
        <span
          style={{
            fontSize: '11px',
            fontWeight: 700,
            color: EDITOR_CHROME_COLORS.textMuted,
            letterSpacing: '0.06em',
            textTransform: 'uppercase',
          }}
        >
          {title}
        </span>
        {open ? (
          <ChevronDown size={14} color={EDITOR_CHROME_COLORS.textMuted} />
        ) : (
          <ChevronRight size={14} color={EDITOR_CHROME_COLORS.textMuted} />
        )}
      </button>
      {open && (
        <div style={{ padding: '4px 18px 16px', display: 'flex', flexDirection: 'column', gap: '16px' }}>
          {children}
        </div>
      )}
    </div>
  );
};

export const RailFieldLabel: React.FC<{ label: string; valueLabel?: string }> = ({ label, valueLabel }) => (
  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '6px' }}>
    <span style={railLabelStyle}>{label}</span>
    {valueLabel && (
      <span style={{ fontSize: '12px', fontWeight: 600, color: EDITOR_CHROME_COLORS.accent, fontVariantNumeric: 'tabular-nums' }}>
        {valueLabel}
      </span>
    )}
  </div>
);

export const RailSegmented: React.FC<{
  options: Array<{ label: string; value: string }>;
  value: string;
  onChange: (val: string) => void;
}> = ({ options, value, onChange }) => (
  <div
    style={{
      display: 'flex',
      gap: '4px',
      padding: '3px',
      borderRadius: '6px',
      backgroundColor: '#f1f5f9',
    }}
  >
    {options.map((opt) => {
      const active = value === opt.value;
      return (
        <button
          key={opt.value}
          type="button"
          onClick={() => onChange(opt.value)}
          style={{
            flex: 1,
            minWidth: 0,
            padding: '6px 8px',
            borderRadius: '4px',
            border: 'none',
            backgroundColor: active ? EDITOR_CHROME_COLORS.white : 'transparent',
            color: active ? EDITOR_CHROME_COLORS.accent : EDITOR_CHROME_COLORS.textMuted,
            fontSize: '12px',
            fontWeight: active ? 600 : 500,
            cursor: 'pointer',
            boxShadow: active ? '0 1px 3px rgba(0, 0, 0, 0.1)' : 'none',
            transition: 'all 0.12s ease',
            textAlign: 'center',
          }}
        >
          {opt.label}
        </button>
      );
    })}
  </div>
);

export const RailToggleRow: React.FC<{
  label: string;
  description?: string;
  checked: boolean;
  onChange: (val: boolean) => void;
}> = ({ label, description, checked, onChange }) => (
  <label
    style={{
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'space-between',
      gap: '10px',
      padding: '6px 0',
      cursor: 'pointer',
    }}
  >
    <div style={{ minWidth: 0 }}>
      <div style={{ fontSize: '13px', fontWeight: 600, color: '#1e293b', lineHeight: 1.3 }}>{label}</div>
      {description && <div style={{ fontSize: '11.5px', color: '#64748b', marginTop: '2px' }}>{description}</div>}
    </div>
    <input
      type="checkbox"
      checked={checked}
      onChange={(e) => onChange(e.target.checked)}
      style={{ accentColor: EDITOR_CHROME_COLORS.accent, width: '18px', height: '18px', cursor: 'pointer', flexShrink: 0 }}
    />
  </label>
);

export const RailDashedAddButton: React.FC<{
  label: string;
  onClick: (e: React.MouseEvent) => void;
  compact?: boolean;
  variant?: 'inline' | 'dashed';
  indentPx?: number;
}> = ({ label, onClick, compact = false, variant = 'inline', indentPx = 12 }) => (
  <button
    type="button"
    onClick={onClick}
    style={{
      width: '100%',
      display: 'flex',
      alignItems: 'center',
      justifyContent: variant === 'dashed' ? 'center' : 'flex-start',
      gap: '7px',
      padding: variant === 'dashed' ? (compact ? '6px 8px' : '8px 10px') : '6px 10px',
      paddingLeft: variant === 'dashed' ? undefined : `${indentPx}px`,
      borderRadius: '6px',
      border: variant === 'dashed' ? '1px dashed #cbd5e1' : 'none',
      backgroundColor: variant === 'dashed' ? '#f8fafc' : 'transparent',
      color: EDITOR_CHROME_COLORS.accent,
      fontSize: compact ? '12.5px' : '13px',
      fontWeight: 500,
      cursor: 'pointer',
      transition: 'background-color 0.12s ease',
    }}
  >
    <PlusCircle size={compact ? 15 : 16} color={EDITOR_CHROME_COLORS.accent} />
    <span>{label}</span>
  </button>
);

/**
 * Footer-consistent Left Rail Block Row:
 * At rest: shows ONLY block Icon + Block Name (+ subtle hidden indicator if hidden).
 * On hover: reveals GripVertical handle + action buttons (Eye / Duplicate / Delete).
 */
export const RailBlockRow: React.FC<{
  label: string;
  icon: React.ReactNode;
  badge?: string;
  isSelected?: boolean;
  isHidden?: boolean;
  isLocked?: boolean;
  isGroup?: boolean;
  isExpanded?: boolean;
  depth?: number;
  draggable?: boolean;
  onClick: () => void;
  onToggleExpand?: (e: React.MouseEvent) => void;
  onToggleVisibility?: (e: React.MouseEvent) => void;
  onDuplicate?: (e: React.MouseEvent) => void;
  onDelete?: (e: React.MouseEvent) => void;
  onMoveUp?: (e: React.MouseEvent) => void;
  onMoveDown?: (e: React.MouseEvent) => void;
  onDragStart?: (e: React.DragEvent) => void;
  onDragEnd?: (e: React.DragEvent) => void;
  onDragOver?: (e: React.DragEvent) => void;
  onDragLeave?: (e: React.DragEvent) => void;
  onDrop?: (e: React.DragEvent) => void;
  isDragging?: boolean;
  extraHoverActions?: React.ReactNode;
}> = ({
  label,
  icon,
  badge,
  isSelected = false,
  isHidden = false,
  isLocked = false,
  isGroup = false,
  isExpanded = true,
  depth = 0,
  draggable = false,
  onClick,
  onToggleExpand,
  onToggleVisibility,
  onDuplicate,
  onDelete,
  onMoveUp,
  onMoveDown,
  onDragStart,
  onDragEnd,
  onDragOver,
  onDragLeave,
  onDrop,
  isDragging = false,
}) => {
  const [hovered, setHovered] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);
  const rowRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (isSelected && rowRef.current) {
      rowRef.current.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
    }
  }, [isSelected]);

  useEffect(() => {
    if (!menuOpen) return;
    const handleOutside = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutside);
    return () => document.removeEventListener('mousedown', handleOutside);
  }, [menuOpen]);

  const hasMoreMenu = Boolean(!isLocked && (onDuplicate || onMoveUp || onMoveDown));

  return (
    <div
      ref={rowRef}
      draggable={draggable && !isLocked}
      onDragStart={isLocked ? undefined : onDragStart}
      onDragEnd={isLocked ? undefined : onDragEnd}
      onDragOver={onDragOver}
      onDragLeave={onDragLeave}
      onDrop={onDrop}
      onClick={onClick}
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
      style={{
        width: '100%',
        boxSizing: 'border-box',
        display: 'flex',
        alignItems: 'center',
        gap: '7px',
        padding: '7px 10px',
        paddingLeft: `${10 + depth * 14}px`,
        backgroundColor: isDragging
          ? '#eff6ff'
          : isSelected
          ? EDITOR_CHROME_COLORS.accentTint
          : hovered
          ? EDITOR_CHROME_COLORS.surfaceSubtle
          : 'transparent',
        borderLeft: isSelected
          ? `3px solid ${EDITOR_CHROME_COLORS.accent}`
          : '3px solid transparent',
        borderRadius: '6px',
        cursor: isDragging ? 'grabbing' : draggable && hovered && !isLocked ? 'grab' : 'pointer',
        opacity: isDragging ? 0.55 : 1,
        boxShadow: isDragging ? '0 4px 12px rgba(37, 99, 235, 0.18)' : 'none',
        minHeight: '36px',
        transition: 'background-color 0.12s ease, opacity 0.12s ease, box-shadow 0.12s ease',
        userSelect: 'none',
        position: 'relative',
      }}
    >
      {isGroup && (
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            onToggleExpand?.(e);
          }}
          style={{
            border: 'none',
            background: 'none',
            padding: 0,
            color: EDITOR_CHROME_COLORS.textMuted,
            display: 'flex',
            cursor: 'pointer',
            flexShrink: 0,
          }}
        >
          {isExpanded ? <ChevronDown size={14} /> : <ChevronRight size={14} />}
        </button>
      )}

      <span
        style={{
          width: '18px',
          height: '18px',
          display: 'inline-flex',
          alignItems: 'center',
          justifyContent: 'center',
          color: isSelected || hovered ? EDITOR_CHROME_COLORS.accent : EDITOR_CHROME_COLORS.textMuted,
          flexShrink: 0,
        }}
      >
        {hovered && draggable && !isLocked ? <GripVertical size={15} /> : icon}
      </span>

      <span
        style={{
          flex: 1,
          minWidth: 0,
          fontSize: '13px',
          fontWeight: isSelected ? 600 : 500,
          color: isSelected ? EDITOR_CHROME_COLORS.accentDark : EDITOR_CHROME_COLORS.textPrimary,
          opacity: isHidden && !isLocked ? 0.45 : 1,
          whiteSpace: 'nowrap',
          overflow: 'hidden',
          textOverflow: 'ellipsis',
        }}
      >
        {label}
      </span>

      {badge && (
        <span
          style={{
            fontSize: '10px',
            fontWeight: 600,
            padding: '1px 6px',
            borderRadius: '4px',
            backgroundColor: '#eff6ff',
            color: '#2563eb',
            flexShrink: 0,
          }}
        >
          {badge}
        </span>
      )}

      {/* Locked items: show ONLY Lock icon on hover (nothing else!) */}
      {isLocked ? (
        hovered ? (
          <div
            onClick={(e) => e.stopPropagation()}
            title="Locked item"
            style={{ display: 'flex', alignItems: 'center', color: '#94a3b8', padding: '2px', flexShrink: 0 }}
          >
            <Lock size={13} />
          </div>
        ) : null
      ) : (
        /* Unlocked items: show ONLY Eye, Delete, and Three-dot More menu on hover */
        <div
          onClick={(e) => e.stopPropagation()}
          style={{
            display: hovered || menuOpen || isHidden ? 'flex' : 'none',
            alignItems: 'center',
            gap: '2px',
            flexShrink: 0,
            position: 'relative',
          }}
        >
          {onToggleVisibility && (hovered || menuOpen || isHidden) && (
            <button
              type="button"
              title={isHidden ? 'Show block' : 'Hide block'}
              onClick={onToggleVisibility}
              style={{
                border: 'none',
                background: 'transparent',
                color: isHidden ? '#94a3b8' : EDITOR_CHROME_COLORS.textMuted,
                padding: '4px',
                borderRadius: '4px',
                cursor: 'pointer',
                display: 'inline-flex',
              }}
            >
              {isHidden ? <EyeOff size={14} /> : <Eye size={14} />}
            </button>
          )}
          {(hovered || menuOpen) && onDelete && (
            <button
              type="button"
              title="Delete"
              onClick={onDelete}
              style={{
                border: 'none',
                background: 'transparent',
                color: EDITOR_CHROME_COLORS.danger,
                padding: '4px',
                borderRadius: '4px',
                cursor: 'pointer',
                display: 'inline-flex',
              }}
            >
              <Trash2 size={14} />
            </button>
          )}
          {(hovered || menuOpen) && hasMoreMenu && (
            <div ref={menuRef} style={{ position: 'relative' }}>
              <button
                type="button"
                title="More actions"
                onClick={() => setMenuOpen((prev) => !prev)}
                style={{
                  border: 'none',
                  background: menuOpen ? '#e2e8f0' : 'transparent',
                  color: EDITOR_CHROME_COLORS.textMuted,
                  padding: '4px',
                  borderRadius: '4px',
                  cursor: 'pointer',
                  display: 'inline-flex',
                }}
              >
                <MoreVertical size={14} />
              </button>
              {menuOpen && (
                <div
                  style={{
                    position: 'absolute',
                    top: '100%',
                    right: 0,
                    marginTop: '4px',
                    backgroundColor: '#ffffff',
                    border: '1px solid #e2e8f0',
                    borderRadius: '8px',
                    boxShadow: '0 6px 18px rgba(15, 23, 42, 0.14)',
                    zIndex: 80,
                    width: '150px',
                    padding: '4px',
                    display: 'flex',
                    flexDirection: 'column',
                    gap: '2px',
                  }}
                >
                  {onDuplicate && (
                    <button
                      type="button"
                      onClick={(e) => {
                        setMenuOpen(false);
                        onDuplicate(e);
                      }}
                      style={railMenuItemStyle}
                    >
                      <Copy size={13} /> <span>Duplicate</span>
                    </button>
                  )}
                  {onMoveUp && (
                    <button
                      type="button"
                      onClick={(e) => {
                        setMenuOpen(false);
                        onMoveUp(e);
                      }}
                      style={railMenuItemStyle}
                    >
                      <ArrowUp size={13} /> <span>Move Up</span>
                    </button>
                  )}
                  {onMoveDown && (
                    <button
                      type="button"
                      onClick={(e) => {
                        setMenuOpen(false);
                        onMoveDown(e);
                      }}
                      style={railMenuItemStyle}
                    >
                      <ArrowDown size={13} /> <span>Move Down</span>
                    </button>
                  )}
                </div>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
};

const railMenuItemStyle: React.CSSProperties = {
  display: 'flex',
  alignItems: 'center',
  gap: '8px',
  width: '100%',
  padding: '6px 8px',
  border: 'none',
  borderRadius: '5px',
  background: 'transparent',
  color: '#334155',
  fontSize: '12.5px',
  fontWeight: 500,
  cursor: 'pointer',
  textAlign: 'left',
};

/**
 * Slide-Over Overlay Right Rail rendered cleanly on top of the active inspector
 */
export const RailOverlayPanel: React.FC<{
  title: string;
  subtitle?: string;
  onClose: () => void;
  children: React.ReactNode;
}> = ({ title, subtitle, onClose, children }) => (
  <div
    style={{
      position: 'absolute',
      inset: 0,
      zIndex: 40,
      backgroundColor: EDITOR_CHROME_COLORS.white,
      display: 'flex',
      flexDirection: 'column',
      height: '100%',
      width: '100%',
    }}
  >
    <RailPanelHeader
      title={title}
      subtitle={subtitle}
      onBack={onClose}
      backTitle="Back to Navigation"
    />
    <div style={{ flex: 1, overflowY: 'auto' }}>{children}</div>
  </div>
);
