import React, { useEffect, useRef } from 'react';
import { Copy, Sparkles, Trash2 } from 'lucide-react';
import { useEditorContextStore } from '../../../store/editorContextStore';
import { findNodeById } from './footerTreeEngine';
import { FooterSettingsPanel } from './FooterSettingsPanel';
import { RailActionButton, RailPanelHeader } from '../ui/EditorRailPrimitives';
import styles from '../../../pages/editor/EditorLayout.module.css';

interface FooterRightEditorProps {
  onClose?: () => void;
}

export const FooterRightEditor: React.FC<FooterRightEditorProps> = ({ onClose }) => {
  const {
    footerTree,
    footerRows,
    pendingFooterTree,
    selectedFooterNodeId,
    pendingFooterTemplateId,
    applyPendingFooterTemplate,
    cancelPendingFooterTemplate,
    duplicateFooterTreeNode,
    deleteFooterTreeNode,
    selectFooterNode,
  } = useEditorContextStore();

  const effectiveTree = pendingFooterTree || footerTree;
  const selectedNode = selectedFooterNodeId
    ? findNodeById(effectiveTree, selectedFooterNodeId)
    : null;
  const selectedTitle = selectedNode?.nodeType === 'group'
    ? (selectedNode.name || 'Group')
    : selectedNode?.name || 'Footer';
  const rootRow = footerRows.find((row) => row.id === 'footer-main') || footerRows[0];
  const scrollRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = 0;
    }
  }, [selectedFooterNodeId]);

  return (
    <div style={{ display: 'flex', flexDirection: 'column', height: '100%', width: '100%', minWidth: 0, overflow: 'hidden' }}>
      <RailPanelHeader
        title={selectedTitle}
        onBack={selectedNode ? () => selectFooterNode(null) : undefined}
        onClose={!selectedNode ? onClose : undefined}
        backTitle="Back to Footer Settings"
      />

      {pendingFooterTemplateId && (
        <div style={{ padding: '10px 18px', background: '#eff6ff', borderBottom: '1px solid #bfdbfe', display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
          <span style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 12, fontWeight: 600, color: '#1d4ed8' }}>
            <Sparkles size={15} /> Previewing template
          </span>
          <span style={{ display: 'flex', gap: 6 }}>
            <button type="button" onClick={applyPendingFooterTemplate} style={smallButton('#2563eb', '#fff')}>Apply</button>
            <button type="button" onClick={cancelPendingFooterTemplate} style={smallButton('#e2e8f0', '#334155')}>Cancel</button>
          </span>
        </div>
      )}

      <div ref={scrollRef} className={styles.propContent} style={{ flex: 1, overflowY: 'auto', overflowX: 'hidden', minWidth: 0, padding: 0 }}>
        <FooterSettingsPanel node={selectedNode} rootRow={rootRow} />

        {/* Inline bottom actions (matching PDP — no sticky footer bar) */}
        {selectedNode && (
          <div style={{ padding: '0 18px 24px', display: 'flex', flexDirection: 'column', gap: '8px' }}>
            <RailActionButton
              label="Duplicate Block"
              icon={<Copy size={14} />}
              variant="secondary"
              onClick={() => duplicateFooterTreeNode(selectedNode.id)}
            />
            <RailActionButton
              label="Delete Block"
              icon={<Trash2 size={14} />}
              variant="danger"
              onClick={() => deleteFooterTreeNode(selectedNode.id)}
            />
          </div>
        )}
      </div>
    </div>
  );
};

const smallButton = (background: string, color: string): React.CSSProperties => ({
  padding: '5px 10px', background, color, border: 0, borderRadius: 5, fontSize: 11.5, fontWeight: 600, cursor: 'pointer',
});
