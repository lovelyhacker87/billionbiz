// ============================================================
// PDP BUILDER — COMPONENT LIBRARY PICKER
// Uses shared FloatingAddPicker (740x540 bottom-left,
// no blur, vertical category rail, minimal icon + label cards).
// ============================================================

import React, { useEffect, useMemo, useState } from 'react';
import { usePdpStore } from './pdpStore';
import {
  PDP_CATEGORIES,
  PDP_BLOCK_DEFINITIONS,
  CURATED_PDP_BLOCK_TYPES,
  isPdpBlockSingleUse,
  isBlockTypeInPdpBlocks,
} from './pdpBlockRegistry';
import type { PdpBlockType } from './types/pdpBlockTypes';
import { PdpIcon } from './pdpIcons';
import {
  FloatingAddPicker,
  type FloatingAddPickerItem,
} from '../ui/FloatingAddPicker';

export const PdpComponentLibraryModal: React.FC = () => {
  const {
    isComponentLibraryOpen,
    closeComponentLibrary,
    addBlock,
    insertPosition,
    insertTargetBlockId,
    getActiveTemplate,
    getSelectedBlock,
    libraryMode,
  } = usePdpStore();

  const [placementOption, setPlacementOption] = useState<'bottom' | 'above' | 'below' | 'inside'>(
    insertPosition,
  );

  const activeTemplate = getActiveTemplate();
  const selectedBlock = getSelectedBlock();

  useEffect(() => {
    if (isComponentLibraryOpen) {
      setPlacementOption(insertPosition);
    }
  }, [isComponentLibraryOpen, libraryMode, insertPosition]);

  const items: FloatingAddPickerItem[] = useMemo(() => {
    const defs = Object.values(PDP_BLOCK_DEFINITIONS)
      .filter((b) => CURATED_PDP_BLOCK_TYPES.has(b.type))
      .sort((a, b) => (a.type === 'group' ? -1 : b.type === 'group' ? 1 : 0));

    return defs.map((block) => {
      const singleUse = isPdpBlockSingleUse(block.type);
      const alreadyAdded =
        singleUse && isBlockTypeInPdpBlocks(block.type, activeTemplate.blocks);
      return {
        id: block.type,
        label: block.name,
        description: block.description,
        category: block.category,
        icon: <PdpIcon name={block.iconName} size={16} />,
        disabled: alreadyAdded,
        badge: alreadyAdded ? 'Added' : undefined,
        keywords: [block.type, block.category],
      };
    });
  }, [activeTemplate.blocks]);

  const categories = useMemo(
    () => ['All', ...PDP_CATEGORIES.map((c) => c.id)],
    [],
  );

  const targetLabel =
    insertPosition === 'inside' &&
    insertTargetBlockId &&
    insertTargetBlockId !== 'section-product-info'
      ? 'Inside Group'
      : libraryMode === 'block'
      ? 'Product Hero'
      : libraryMode === 'section'
      ? 'Template'
      : 'PDP';

  return (
    <FloatingAddPicker
      isOpen={isComponentLibraryOpen}
      mode={libraryMode === 'section' ? 'section' : 'block'}
      title={libraryMode === 'section' ? 'Add Section' : 'Add Block'}
      contextLabel={targetLabel}
      items={items}
      categories={categories}
      footerExtra={
        selectedBlock ? (
          <select
            value={placementOption}
            onChange={(e) => setPlacementOption(e.target.value as any)}
            title="Insert placement"
            style={{
              height: '24px',
              padding: '0 6px',
              borderRadius: '6px',
              border: '1px solid #cbd5e1',
              backgroundColor: '#ffffff',
              fontSize: '11px',
              fontWeight: 600,
              color: '#334155',
              outline: 'none',
              cursor: 'pointer',
            }}
          >
            <option value="bottom">At bottom</option>
            <option value="above">Above {selectedBlock.name}</option>
            <option value="below">Below {selectedBlock.name}</option>
            {selectedBlock.type === 'group' && (
              <option value="inside">Inside {selectedBlock.name}</option>
            )}
          </select>
        ) : undefined
      }
      onSelect={(item) => {
        addBlock(
          item.id as PdpBlockType,
          placementOption,
          insertTargetBlockId || selectedBlock?.id,
        );
      }}
      onClose={closeComponentLibrary}
    />
  );
};
