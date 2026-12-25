import React, { useState } from 'react';
import { ChevronDown } from 'lucide-react';

interface CollapsibleGroupProps {
  label: string;
  defaultCollapsed?: boolean;
  children: React.ReactNode;
}

export const CollapsibleGroup: React.FC<CollapsibleGroupProps> = ({
  label,
  defaultCollapsed = false,
  children,
}) => {
  const [isCollapsed, setIsCollapsed] = useState(defaultCollapsed);

  return (
    <div style={{
      paddingBottom: isCollapsed ? '10px' : '18px',
      marginBottom: '6px',
    }}>
      <button
        type="button"
        onClick={() => setIsCollapsed(!isCollapsed)}
        style={{
          width: '100%',
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          cursor: 'pointer',
          padding: '6px 0',
          marginBottom: isCollapsed ? 0 : '12px',
          userSelect: 'none',
          background: 'transparent',
          border: 'none',
          textAlign: 'left',
        }}
      >
        <span style={{
          fontSize: '11px',
          fontWeight: 700,
          color: '#64748b',
          textTransform: 'uppercase',
          letterSpacing: '0.06em',
        }}>
          {label}
        </span>
        <ChevronDown
          size={15}
          style={{
            color: '#94a3b8',
            transform: isCollapsed ? 'rotate(-90deg)' : 'rotate(0deg)',
            transition: 'transform 0.15s ease',
          }}
        />
      </button>
      {!isCollapsed && (
        <div style={{
          display: 'flex',
          flexDirection: 'column',
          gap: '16px',
        }}>
          {children}
        </div>
      )}
    </div>
  );
};
