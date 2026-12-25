import React from 'react';

interface StorefrontSkeletonPreviewProps {
  layout?: 'storefront' | 'product' | 'catalog' | 'minimal';
  animation?: 'wave' | 'pulse';
  baseColor?: string;
  highlightColor?: string;
  radius?: number;
  showHeader?: boolean;
  speedSec?: string;
  compact?: boolean;
  fullWidth?: boolean;
}

export const StorefrontSkeletonPreview: React.FC<StorefrontSkeletonPreviewProps> = ({
  layout = 'storefront',
  animation = 'wave',
  baseColor = '#e2e8f0',
  highlightColor = '#f8fafc',
  radius = 8,
  showHeader = true,
  speedSec = '1.3s',
  compact = false,
  fullWidth = false,
}) => {
  const blockStyle = (h: number | string, w: number | string = '100%', extraRadius?: number): React.CSSProperties => ({
    height: typeof h === 'number' ? `${h}px` : h,
    width: typeof w === 'number' ? `${w}px` : w,
    borderRadius: `${extraRadius ?? radius}px`,
    background:
      animation === 'wave'
        ? `linear-gradient(90deg, ${baseColor} 25%, ${highlightColor} 50%, ${baseColor} 75%)`
        : baseColor,
    backgroundSize: animation === 'wave' ? '220% 100%' : undefined,
    animation:
      animation === 'wave'
        ? `skeletonShimmer ${speedSec} infinite linear`
        : `skeletonPulse ${speedSec} infinite ease-in-out`,
    flexShrink: 0,
  });

  const pad = compact ? '10px' : fullWidth ? '24px 32px' : '28px';
  const gap = compact ? '8px' : '18px';

  return (
    <div style={{ width: '100%', maxWidth: compact || fullWidth ? '100%' : '980px', margin: '0 auto', padding: pad, boxSizing: 'border-box', display: 'flex', flexDirection: 'column', gap }}>
      {showHeader && (
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '10px' }}>
          <div style={blockStyle(compact ? 14 : 26, compact ? 52 : 120, Math.min(radius, 6))} />
          <div style={{ display: 'flex', gap: compact ? '6px' : '14px' }}>
            <div style={blockStyle(compact ? 8 : 14, compact ? 26 : 60, 4)} />
            <div style={blockStyle(compact ? 8 : 14, compact ? 26 : 60, 4)} />
            <div style={blockStyle(compact ? 8 : 14, compact ? 26 : 60, 4)} />
          </div>
          <div style={blockStyle(compact ? 14 : 26, compact ? 26 : 80, Math.min(radius, 6))} />
        </div>
      )}

      {layout === 'product' ? (
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap }}>
          <div style={blockStyle(compact ? 68 : 280)} />
          <div style={{ display: 'flex', flexDirection: 'column', gap: compact ? '6px' : '12px' }}>
            <div style={blockStyle(compact ? 10 : 18, '45%', 4)} />
            <div style={blockStyle(compact ? 14 : 30, '90%', 6)} />
            <div style={blockStyle(compact ? 12 : 24, '35%', 6)} />
            <div style={{ display: 'flex', gap: '6px' }}>
              <div style={blockStyle(compact ? 16 : 36, compact ? 28 : 64, 6)} />
              <div style={blockStyle(compact ? 16 : 36, compact ? 28 : 64, 6)} />
              <div style={blockStyle(compact ? 16 : 36, compact ? 28 : 64, 6)} />
            </div>
            <div style={blockStyle(compact ? 20 : 44, '100%', Math.min(radius, 8))} />
          </div>
        </div>
      ) : layout === 'minimal' ? (
        <div style={{ display: 'flex', flexDirection: 'column', gap: compact ? '8px' : '16px', alignItems: 'center', paddingTop: compact ? '4px' : '32px' }}>
          <div style={blockStyle(compact ? 16 : 32, '55%')} />
          <div style={blockStyle(compact ? 10 : 16, '75%')} />
          <div style={blockStyle(compact ? 10 : 16, '60%')} />
          <div style={blockStyle(compact ? 20 : 42, compact ? 70 : 160)} />
        </div>
      ) : layout === 'catalog' ? (
        <div style={{ display: 'grid', gridTemplateColumns: compact ? 'repeat(3, 1fr)' : 'repeat(4, 1fr)', gap }}>
          {[0, 1, 2, ...(compact ? [] : [3])].map((idx) => (
            <div key={idx} style={{ display: 'flex', flexDirection: 'column', gap: compact ? '4px' : '8px' }}>
              <div style={blockStyle(compact ? 42 : 160)} />
              <div style={blockStyle(compact ? 8 : 14, '75%', 4)} />
              <div style={blockStyle(compact ? 7 : 12, '45%', 4)} />
            </div>
          ))}
        </div>
      ) : (
        <>
          <div style={blockStyle(compact ? 42 : 190)} />
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap }}>
            {[0, 1, 2].map((idx) => (
              <div key={idx} style={{ display: 'flex', flexDirection: 'column', gap: compact ? '4px' : '8px' }}>
                <div style={blockStyle(compact ? 28 : 110)} />
                <div style={blockStyle(compact ? 7 : 13, '80%', 4)} />
                <div style={blockStyle(compact ? 6 : 11, '50%', 4)} />
              </div>
            ))}
          </div>
        </>
      )}

      <style>{`
        @keyframes skeletonShimmer {
          0% { background-position: 200% 0; }
          100% { background-position: -200% 0; }
        }
        @keyframes skeletonPulse {
          0%, 100% { opacity: 0.45; }
          50% { opacity: 1; }
        }
      `}</style>
    </div>
  );
};
