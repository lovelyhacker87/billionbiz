// ============================================================
// HEADER LEFT RAIL — BLOCK TREE PANEL (FOOTER EDITOR PARITY)
// Clean borderless expandable tree UI matching Footer Left Rail:
// - At rest: Chevron / Folder / Block Icon + Label only
// - Hover reveals Grip handle & contextual actions (NO dual arrow icon)
// - Drag-and-drop reordering within zones, across zones, and into slots
// - Inline "+ Add block" inside Left, Center, Right zones and Groups
// - Clean anchored inline "+ Add section" popover below items
// ============================================================

import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ChevronDown,
  ChevronRight,
  Folder,
  Layers,
  Megaphone,
  Sparkles,
  Image,
  Menu,
  Search,
  ShoppingBag,
  User,
  Heart,
  MousePointerClick,
  Type,
  Globe,
  Share2,
  SeparatorVertical,
  MoveHorizontal,
  PanelLeftOpen,
  Eye,
  EyeOff,
  Copy,
  Trash2,
  Lock,
  MoreVertical,
  Plus,
  Code,
  GripVertical,
} from 'lucide-react';
import {
  DndContext,
  DragOverlay,
  PointerSensor,
  KeyboardSensor,
  closestCenter,
  useSensor,
  useSensors,
  type DragEndEvent,
  type DragStartEvent,
} from '@dnd-kit/core';
import {
  SortableContext,
  sortableKeyboardCoordinates,
  useSortable,
  verticalListSortingStrategy,
} from '@dnd-kit/sortable';
import { restrictToParentElement, restrictToVerticalAxis } from '@dnd-kit/modifiers';
import { CSS } from '@dnd-kit/utilities';
import { useEditorContextStore } from '../../../store/editorContextStore';
import { useLandingEditorStore } from '../../../store/landingEditorStore';
import type { HeaderElement, HeaderRow, HeaderRowType } from './types';
import {
  HEADER_BLOCK_CATALOG,
  HEADER_SECTION_CATALOG,
  migrateHeaderRowBlocks,
} from './headerBlocks';
import {
  FloatingAddPicker,
  type FloatingAddPickerItem,
} from '../ui/FloatingAddPicker';
import {
  EDITOR_CHROME_COLORS,
  RailBlockRow,
  RailDashedAddButton,
} from '../ui/EditorRailPrimitives';
import { scrollPreviewToHeaderSection } from '../utils/previewScroll';

const getElementIcon = (type: string) => {
  switch (type) {
    case 'group':
      return Folder;
    case 'logo':
      return Image;
    case 'navigation':
    case 'navigation-menu':
    case 'primary-nav':
    case 'menubar-nav':
      return Menu;
    case 'search':
    case 'menubar-search':
      return Search;
    case 'icon-cart':
    case 'cart':
      return ShoppingBag;
    case 'icon-account':
    case 'account':
    case 'menubar-account':
      return User;
    case 'icon-wishlist':
    case 'wishlist':
    case 'menubar-wishlist':
      return Heart;
    case 'icon-custom':
      return Sparkles;
    case 'cta':
    case 'menubar-cta':
      return MousePointerClick;
    case 'menu':
      return PanelLeftOpen;
    case 'text':
    case 'promo-text':
      return Type;
    case 'localization':
      return Globe;
    case 'social-links':
      return Share2;
    case 'divider':
      return SeparatorVertical;
    case 'spacer':
      return MoveHorizontal;
    case 'custom-html':
      return Code;
    default:
      return Layers;
  }
};

const getRowIcon = (type: HeaderRowType) => {
  if (type === 'announcement') return Megaphone;
  if (type === 'primary-nav') return Folder;
  if (type === 'custom-section' || type === 'custom-row') return Code;
  return Layers;
};

interface DropSlotLineProps {
  visible: boolean;
  isDragOver: boolean;
  indentPx?: number;
  onDragOver: (e: React.DragEvent) => void;
  onDragLeave: () => void;
  onDrop: (e: React.DragEvent) => void;
  onInsertClick?: () => void;
}

const HeaderDropLine: React.FC<DropSlotLineProps> = ({
  visible,
  isDragOver,
  indentPx = 22,
  onDragOver,
  onDragLeave,
  onDrop,
  onInsertClick,
}) => {
  const [hovered, setHovered] = useState(false);
  const active = isDragOver || hovered;

  return (
    <div
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
      onDragOver={onDragOver}
      onDragLeave={onDragLeave}
      onDrop={onDrop}
      onClick={(e) => {
        if (onInsertClick) {
          e.stopPropagation();
          onInsertClick();
        }
      }}
      style={{
        height: active ? '14px' : visible ? '10px' : '6px',
        margin: '-2px 0',
        paddingLeft: `${indentPx}px`,
        paddingRight: '8px',
        display: 'flex',
        alignItems: 'center',
        cursor: isDragOver ? 'copy' : onInsertClick ? 'pointer' : 'default',
        position: 'relative',
        transition: 'all 0.1s ease',
      }}
    >
      <div
        style={{
          width: '100%',
          height: active ? '2px' : '0px',
          backgroundColor: active ? '#2563eb' : 'transparent',
          borderRadius: '2px',
          position: 'relative',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
        }}
      >
        {isDragOver && (
          <span
            style={{
              position: 'absolute',
              backgroundColor: '#2563eb',
              color: '#ffffff',
              fontSize: '9.5px',
              fontWeight: 700,
              padding: '1px 7px',
              borderRadius: '999px',
              pointerEvents: 'none',
            }}
          >
            Drop here
          </span>
        )}
        {!isDragOver && hovered && onInsertClick && (
          <span
            style={{
              position: 'absolute',
              backgroundColor: '#2563eb',
              color: '#ffffff',
              fontSize: '9.5px',
              fontWeight: 700,
              padding: '1px 7px',
              borderRadius: '999px',
              display: 'inline-flex',
              alignItems: 'center',
              gap: '3px',
              pointerEvents: 'none',
            }}
          >
            <Plus size={9} /> Add
          </span>
        )}
      </div>
    </div>
  );
};

const isNavElement = (el?: HeaderElement | null) =>
  Boolean(el && (el.type === 'navigation' || el.type === 'primary-nav' || el.type === 'navigation-menu'));

interface SortableHeaderRowShellProps {
  rowId: string;
  isDraggingGlobal: boolean;
  children: (props: {
    setHandleRef: (node: HTMLElement | null) => void;
    handleAttributes: Record<string, any>;
    handleListeners: Record<string, any> | undefined;
    isDragging: boolean;
  }) => React.ReactNode;
}

const SortableHeaderRowShell: React.FC<SortableHeaderRowShellProps> = ({
  rowId,
  children,
}) => {
  const {
    attributes,
    listeners,
    setNodeRef,
    setActivatorNodeRef,
    transform,
    transition,
    isDragging,
  } = useSortable({ id: rowId });

  return (
    <div
      ref={setNodeRef}
      style={{
        transform: CSS.Transform.toString(transform),
        transition: transition || 'transform 200ms cubic-bezier(0.2, 0, 0, 1)',
        opacity: isDragging ? 0.32 : 1,
        position: 'relative',
        zIndex: isDragging ? 2 : 1,
        display: 'flex',
        flexDirection: 'column',
      }}
    >
      {children({
        setHandleRef: setActivatorNodeRef,
        handleAttributes: attributes as Record<string, any>,
        handleListeners: listeners as Record<string, any> | undefined,
        isDragging,
      })}
    </div>
  );
};

export const ComponentTreePanel: React.FC<{ editorType?: 'header' | 'footer' }> = () => {
  const {
    headerRows,
    selectedTarget,
    selectTarget,
    updateHeaderRow,
    toggleHeaderRowVisibility,
    duplicateHeaderRow,
    deleteHeaderRow,
    addHeaderRow,
    addHeaderElement,
    updateHeaderElement,
    toggleHeaderElementVisibility,
    duplicateHeaderElement,
    deleteHeaderElement,
    moveHeaderElementZone,
    reorderHeaderRows,
  } = useEditorContextStore();

  const rowSensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 4 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  );

  const { device, isRightSidebarOpen, setRightSidebarOpen } = useLandingEditorStore();
  const activeDevice = (device === 'tablet' || device === 'mobile' ? device : 'desktop') as 'desktop' | 'tablet' | 'mobile';

  const normalizedRows = useMemo(
    () =>
      (headerRows || [])
        .filter(
          (r) =>
            r.type === 'announcement' ||
            r.type === 'primary-nav' ||
            r.type === 'custom-section' ||
            r.type === 'custom-row' ||
            r.type === 'header-row' ||
            r.isVisible !== false,
        )
        .map(migrateHeaderRowBlocks),
    [headerRows],
  );

  const [expandedRowIds, setExpandedRowIds] = useState<Record<string, boolean>>({});
  const [expandedZoneIds, setExpandedZoneIds] = useState<Record<string, boolean>>({});
  const [expandedGroupIds, setExpandedGroupIds] = useState<Record<string, boolean>>({});
  const [hoveredRowId, setHoveredRowId] = useState<string | null>(null);
  const [openRowMenuId, setOpenRowMenuId] = useState<string | null>(null);
  const [floatingPicker, setFloatingPicker] = useState<{
    isOpen: boolean;
    mode: 'section' | 'block';
    scope: 'section' | 'zone' | 'group' | 'row' | 'menubar';
    rowId?: string;
    rowType?: HeaderRowType;
    zone?: 'left' | 'center' | 'right';
    parentGroupId?: string;
    targetLabel: string;
    anchorRect: DOMRect | null;
  }>({
    isOpen: false,
    mode: 'section',
    scope: 'section',
    targetLabel: 'Header',
    anchorRect: null,
  });
  const [dragState, setDragState] = useState<{ rowId: string; elementId: string } | null>(null);
  const [dragOverSlot, setDragOverSlot] = useState<string | null>(null);
  const [activeDragRowId, setActiveDragRowId] = useState<string | null>(null);
  const [draggingMenubarId, setDraggingMenubarId] = useState<string | null>(null);
  const [dragOverMenubarSlot, setDragOverMenubarSlot] = useState<{ id: string; pos: 'before' | 'after' } | null>(null);
  const [dragGroupState, setDragGroupState] = useState<{ rowId: string; groupId: string; childId: string } | null>(null);
  const [dragOverGroupSlot, setDragOverGroupSlot] = useState<{ groupId: string; childId: string; pos: 'before' | 'after' } | null>(null);
  const rowRefs = useRef<Record<string, HTMLDivElement | null>>({});
  const skipAutoExpandRef = useRef<string | null>(null);

  const handleRowDragStart = (event: DragStartEvent) => {
    const id = String(event.active.id);
    setActiveDragRowId(id);
    setOpenRowMenuId(null);
    // Instantly collapse all expanded sections so reordering is super crisp and smooth
    setExpandedRowIds({});
  };

  const handleRowDragEnd = (event: DragEndEvent) => {
    const { active, over } = event;
    setActiveDragRowId(null);
    if (!over || active.id === over.id) return;
    const fromIdx = headerRows.findIndex((r) => r.id === active.id);
    const toIdx = headerRows.findIndex((r) => r.id === over.id);
    if (fromIdx !== -1 && toIdx !== -1 && fromIdx !== toIdx) {
      reorderHeaderRows(fromIdx, toIdx);
    }
  };

  const handleRowDragCancel = () => {
    setActiveDragRowId(null);
  };

  const activeDragRow = activeDragRowId
    ? normalizedRows.find((r) => r.id === activeDragRowId) || null
    : null;

  // Auto-expand ancestor row, zone, and nested groups whenever a header block is selected (e.g. from preview click)
  useEffect(() => {
    if (
      (selectedTarget.type !== 'row' && selectedTarget.type !== 'element') ||
      selectedTarget.editorType !== 'header'
    ) {
      return;
    }
    const targetRowId = selectedTarget.rowId;
    if (!targetRowId) return;

    const row = normalizedRows.find((r) => r.id === targetRowId);
    if (!row) return;

    if (skipAutoExpandRef.current === `row:${row.id}`) {
      skipAutoExpandRef.current = null;
      return;
    }

    setExpandedRowIds((prev) => (prev[row.id] ? prev : { ...prev, [row.id]: true }));

    if (selectedTarget.type === 'row') {
      requestAnimationFrame(() => {
        rowRefs.current[row.id]?.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
      });
      return;
    }

    if (selectedTarget.type === 'element') {
      const targetElId = selectedTarget.elementId;
      const targetElType = selectedTarget.elementType;

      // Menubar or any of its virtual drawer child blocks
      if (
        targetElType === 'menubar' ||
        targetElType?.startsWith('menubar-') ||
        targetElId === 'el-menubar' ||
        targetElId?.startsWith('el-menubar-')
      ) {
        if (skipAutoExpandRef.current === 'zone:menubar') {
          skipAutoExpandRef.current = null;
          return;
        }
        setExpandedZoneIds((prev) => (prev.menubar ? prev : { ...prev, menubar: true }));
        return;
      }

      if (skipAutoExpandRef.current === `group:${targetElId}`) {
        skipAutoExpandRef.current = null;
        return;
      }

      // Helper to recursively collect ancestor group IDs containing targetElId
      const findGroupAncestors = (elements: HeaderElement[], targetId: string, path: string[] = []): string[] | null => {
        for (const item of elements) {
          if (item.id === targetId) {
            return item.type === 'group' ? [...path, item.id] : path;
          }
          if (item.children?.length) {
            const nested = findGroupAncestors(item.children, targetId, [...path, item.id]);
            if (nested) return nested;
          }
        }
        return null;
      };

      const navEl = (row.elements || []).find(isNavElement);
      const isNavBelow =
        row.type === 'primary-nav' &&
        activeDevice !== 'mobile' &&
        Boolean(row.layout?.navPlacement === 'below' || navEl?.props?.placement === 'below');

      // If Navigation is placed in the Bottom Row, expand 'bottom' directly
      if (isNavBelow && navEl && targetElId === navEl.id) {
        setExpandedZoneIds((prev) => (prev.bottom ? prev : { ...prev, bottom: true }));
        return;
      }

      const zones: Array<'left' | 'center' | 'right'> = ['left', 'center', 'right'];
      const arr = row.layout?.responsiveArrangement?.[activeDevice];
      for (const z of zones) {
        const zoneEls = arr
          ? (arr[z] || [])
              .map((key) =>
                row.elements.find((e) => e.id === key) ||
                row.elements.find((e) => e.type === key || (key === 'navigation' && e.type === 'navigation')),
              )
              .filter(Boolean) as HeaderElement[]
          : row.elements.filter((e) => (e.zone || 'right') === z);

        const groupPath = findGroupAncestors(zoneEls, targetElId);
        if (groupPath) {
          setExpandedZoneIds((prev) => (prev[z] ? prev : { ...prev, [z]: true }));
          if (groupPath.length > 0) {
            setExpandedGroupIds((prev) => {
              const next = { ...prev };
              let changed = false;
              for (const gid of groupPath) {
                if (!next[gid]) {
                  next[gid] = true;
                  changed = true;
                }
              }
              return changed ? next : prev;
            });
          }
          break;
        }
      }

      // Also handle top-level (non-primary) elements that might live directly inside a row
      const directGroupPath = findGroupAncestors(row.elements || [], targetElId);
      if (directGroupPath && directGroupPath.length > 0) {
        setExpandedGroupIds((prev) => {
          const next = { ...prev };
          let changed = false;
          for (const gid of directGroupPath) {
            if (!next[gid]) {
              next[gid] = true;
              changed = true;
            }
          }
          return changed ? next : prev;
        });
      }
    }
  }, [selectedTarget, normalizedRows, activeDevice]);

  const toggleRowExpand = (rowId: string) => {
    setExpandedRowIds((prev) => ({ ...prev, [rowId]: !(prev[rowId] ?? false) }));
  };

  const toggleZoneExpand = (zoneKey: string) => {
    setExpandedZoneIds((prev) => ({ ...prev, [zoneKey]: !(prev[zoneKey] ?? false) }));
  };

  const toggleGroupExpand = (groupId: string) => {
    setExpandedGroupIds((prev) => ({ ...prev, [groupId]: !(prev[groupId] ?? false) }));
  };

  const openRowSettings = (rowId: string) => {
    const targetRow = normalizedRows.find((r) => r.id === rowId);
    const isFlat = targetRow?.type === 'announcement' || targetRow?.type === 'custom-section';
    skipAutoExpandRef.current = `row:${rowId}`;
    if (!isFlat) {
      setExpandedRowIds((prev) => ({ ...prev, [rowId]: !(prev[rowId] ?? false) }));
    }
    selectTarget({ type: 'row', editorType: 'header', rowId });
    setRightSidebarOpen(true);
  };

  const openElementSettings = (rowId: string, el: HeaderElement) => {
    if (el.type === 'group') {
      skipAutoExpandRef.current = `group:${el.id}`;
      setExpandedGroupIds((prev) => ({ ...prev, [el.id]: !(prev[el.id] ?? false) }));
    } else if (el.type === 'menubar') {
      skipAutoExpandRef.current = 'zone:menubar';
      setExpandedZoneIds((prev) => ({ ...prev, menubar: !(prev.menubar ?? false) }));
    }
    selectTarget({
      type: 'element',
      editorType: 'header',
      rowId,
      elementId: el.id,
      elementType: el.type,
    });
    setRightSidebarOpen(true);
  };

  const getSlotElements = (row: HeaderRow, slot: 'left' | 'center' | 'right') => {
    const arr = row.layout?.responsiveArrangement?.[activeDevice];
    const flat = row.elements || [];
    if (!arr) {
      return flat.filter((el) => (el.zone || 'right') === slot);
    }
    const keys = arr[slot] || [];
    const matched: HeaderElement[] = [];
    for (const key of keys) {
      const found =
        flat.find((e) => e.id === key) ||
        flat.find((e) => e.type === key || (key === 'navigation' && e.type === 'navigation'));
      if (found && !matched.some((m) => m.id === found.id)) {
        matched.push(found);
      }
    }
    return matched;
  };

  const renderElementNode = (
    row: HeaderRow,
    el: HeaderElement,
    depth = 1,
    zoneDropCtx?: {
      zoneKey: 'left' | 'center' | 'right';
      index: number;
      onDropAt: (targetIdx: number) => void;
    },
    groupDropCtx?: {
      groupId: string;
      index: number;
      onDropAt: (targetIdx: number) => void;
    },
  ): React.ReactNode => {
    const isSelected =
      isRightSidebarOpen &&
      selectedTarget.type === 'element' &&
      selectedTarget.rowId === row.id &&
      selectedTarget.elementId === el.id;
    const isGroup = el.type === 'group';
    const isExpanded = expandedGroupIds[el.id] ?? false;
    const IconComp = getElementIcon(el.type);
    const isHidden = el.isVisible === false;
    const isLockedEl = Boolean(el.isLocked);

    const badgeText =
      isNavElement(el) &&
      (row.layout?.navPlacement === 'below' || el.props?.placement === 'below') &&
      activeDevice !== 'mobile' &&
      depth < 2
        ? 'Below'
        : el.type === 'search' &&
          activeDevice === 'mobile' &&
          el.props?.mobileBehavior === 'menubar'
        ? 'In Menubar'
        : undefined;

    const beforeSlotKey = zoneDropCtx ? `${row.id}:${zoneDropCtx.zoneKey}:${zoneDropCtx.index}` : '';
    const afterSlotKey = zoneDropCtx ? `${row.id}:${zoneDropCtx.zoneKey}:${zoneDropCtx.index + 1}` : '';
    const showGroupBefore = Boolean(
      groupDropCtx &&
        dragGroupState &&
        dragGroupState.groupId === groupDropCtx.groupId &&
        dragGroupState.childId !== el.id &&
        dragOverGroupSlot?.groupId === groupDropCtx.groupId &&
        dragOverGroupSlot?.childId === el.id &&
        dragOverGroupSlot?.pos === 'before',
    );
    const showGroupAfter = Boolean(
      groupDropCtx &&
        dragGroupState &&
        dragGroupState.groupId === groupDropCtx.groupId &&
        dragGroupState.childId !== el.id &&
        dragOverGroupSlot?.groupId === groupDropCtx.groupId &&
        dragOverGroupSlot?.childId === el.id &&
        dragOverGroupSlot?.pos === 'after',
    );
    const showBeforeLine =
      showGroupBefore ||
      Boolean(zoneDropCtx && dragState && dragState.elementId !== el.id && dragOverSlot === beforeSlotKey);
    const showAfterLine =
      showGroupAfter ||
      Boolean(zoneDropCtx && dragState && dragState.elementId !== el.id && dragOverSlot === afterSlotKey);

    const indicatorDot = (
      <span
        style={{
          position: 'absolute',
          left: `${12 + depth * 14}px`,
          width: '6px',
          height: '6px',
          borderRadius: '50%',
          backgroundColor: '#2563eb',
          transform: 'translate(-50%, -2px)',
          pointerEvents: 'none',
        }}
      />
    );

    return (
      <div key={el.id} style={{ position: 'relative' }}>
        {showBeforeLine && (
          <div
            aria-hidden="true"
            style={{
              position: 'absolute',
              top: 0,
              left: `${12 + depth * 14}px`,
              right: '8px',
              height: '2px',
              backgroundColor: '#2563eb',
              borderRadius: '2px',
              zIndex: 20,
              pointerEvents: 'none',
            }}
          >
            {indicatorDot}
          </div>
        )}
        <RailBlockRow
          label={el.name}
          icon={<IconComp size={15} />}
          badge={badgeText}
          isSelected={isSelected}
          isHidden={isHidden}
          isLocked={isLockedEl}
          isGroup={isGroup}
          isExpanded={isExpanded}
          depth={depth}
          draggable={!isLockedEl && (Boolean(zoneDropCtx) || Boolean(groupDropCtx) || depth <= 2)}
          isDragging={dragState?.elementId === el.id || dragGroupState?.childId === el.id}
          onDragStart={(e) => {
            if (isLockedEl) return;
            e.stopPropagation();
            if (groupDropCtx) {
              e.dataTransfer.setData('text/plain', `group:${groupDropCtx.groupId}:${el.id}`);
              e.dataTransfer.effectAllowed = 'move';
              setDragGroupState({ rowId: row.id, groupId: groupDropCtx.groupId, childId: el.id });
              return;
            }
            if (depth > 2) return;
            e.dataTransfer.setData('text/plain', el.id);
            e.dataTransfer.effectAllowed = 'move';
            setDragState({ rowId: row.id, elementId: el.id });
          }}
          onDragEnd={() => {
            setDragState(null);
            setDragOverSlot(null);
            setDragGroupState(null);
            setDragOverGroupSlot(null);
          }}
          onDragOver={
            groupDropCtx
              ? (e) => {
                  if (!dragGroupState || dragGroupState.groupId !== groupDropCtx.groupId || dragGroupState.childId === el.id) return;
                  e.preventDefault();
                  e.stopPropagation();
                  e.dataTransfer.dropEffect = 'move';
                  const rect = (e.currentTarget as HTMLElement).getBoundingClientRect();
                  const pos: 'before' | 'after' = e.clientY - rect.top < rect.height / 2 ? 'before' : 'after';
                  setDragOverGroupSlot((prev) =>
                    prev?.groupId === groupDropCtx.groupId && prev?.childId === el.id && prev?.pos === pos
                      ? prev
                      : { groupId: groupDropCtx.groupId, childId: el.id, pos },
                  );
                }
              : zoneDropCtx
              ? (e) => {
                  if (!dragState || dragState.rowId !== row.id || dragState.elementId === el.id) return;
                  e.preventDefault();
                  e.stopPropagation();
                  e.dataTransfer.dropEffect = 'move';
                  const rect = (e.currentTarget as HTMLElement).getBoundingClientRect();
                  const isTopHalf = e.clientY - rect.top < rect.height / 2;
                  const targetSlot = isTopHalf ? beforeSlotKey : afterSlotKey;
                  if (dragOverSlot !== targetSlot) setDragOverSlot(targetSlot);
                }
              : undefined
          }
          onDrop={
            groupDropCtx
              ? (e) => {
                  if (!dragGroupState || dragGroupState.groupId !== groupDropCtx.groupId || dragGroupState.childId === el.id) return;
                  e.preventDefault();
                  e.stopPropagation();
                  const rect = (e.currentTarget as HTMLElement).getBoundingClientRect();
                  const isTopHalf = e.clientY - rect.top < rect.height / 2;
                  groupDropCtx.onDropAt(isTopHalf ? groupDropCtx.index : groupDropCtx.index + 1);
                }
              : zoneDropCtx
              ? (e) => {
                  if (!dragState || dragState.rowId !== row.id || dragState.elementId === el.id) return;
                  e.preventDefault();
                  e.stopPropagation();
                  const rect = (e.currentTarget as HTMLElement).getBoundingClientRect();
                  const isTopHalf = e.clientY - rect.top < rect.height / 2;
                  zoneDropCtx.onDropAt(isTopHalf ? zoneDropCtx.index : zoneDropCtx.index + 1);
                }
              : undefined
          }
          onClick={() => {
            openElementSettings(row.id, el);
            scrollPreviewToHeaderSection(row.id);
          }}
          onToggleExpand={() => toggleGroupExpand(el.id)}
          onToggleVisibility={() => toggleHeaderElementVisibility(row.id, el.id)}
          onDuplicate={() => duplicateHeaderElement(row.id, el.id)}
          onDelete={!isLockedEl ? () => deleteHeaderElement(row.id, el.id) : undefined}
        />
        {showAfterLine && (
          <div
            aria-hidden="true"
            style={{
              position: 'absolute',
              bottom: 0,
              left: `${12 + depth * 14}px`,
              right: '8px',
              height: '2px',
              backgroundColor: '#2563eb',
              borderRadius: '2px',
              zIndex: 20,
              pointerEvents: 'none',
            }}
          >
            {indicatorDot}
          </div>
        )}

        {/* Nested Children inside Group Container (smooth top/middle/bottom DnD) */}
        {isGroup && isExpanded && (
          <div style={{ display: 'flex', flexDirection: 'column' }}>
            {(el.children || []).map((child, cIdx, arr) =>
              renderElementNode(row, child, depth + 1, undefined, {
                groupId: el.id,
                index: cIdx,
                onDropAt: (targetIdx) => {
                  if (!dragGroupState || dragGroupState.groupId !== el.id) return;
                  const fromIdx = arr.findIndex((item) => item.id === dragGroupState.childId);
                  if (fromIdx !== -1 && fromIdx !== targetIdx && fromIdx + 1 !== targetIdx) {
                    const nextChildren = [...arr];
                    const [moved] = nextChildren.splice(fromIdx, 1);
                    const insertIdx = fromIdx < targetIdx ? targetIdx - 1 : targetIdx;
                    nextChildren.splice(Math.max(0, Math.min(nextChildren.length, insertIdx)), 0, moved);
                    updateHeaderElement(row.id, el.id, { children: nextChildren });
                  }
                  setDragGroupState(null);
                  setDragOverGroupSlot(null);
                },
              }),
            )}
            <RailDashedAddButton
              compact
              variant="inline"
              indentPx={12 + (depth + 1) * 14}
              label="Add block"
              onClick={(e) => {
                e.stopPropagation();
                setFloatingPicker({
                  isOpen: true,
                  mode: 'block',
                  scope: 'group',
                  rowId: row.id,
                  rowType: row.type,
                  parentGroupId: el.id,
                  targetLabel: el.name,
                  anchorRect: (e.currentTarget as HTMLElement).getBoundingClientRect(),
                });
              }}
            />
          </div>
        )}
      </div>
    );
  };

  const renderPrimaryZones = (row: HeaderRow) => {
    const zones: Array<{ key: 'left' | 'center' | 'right'; label: string }> = [
      { key: 'left', label: 'Left' },
      { key: 'center', label: 'Center' },
      { key: 'right', label: 'Right' },
    ];
    const menubarEl = (row.elements || []).find((e) => e.type === 'menubar');
    const navEl = (row.elements || []).find(isNavElement);
    const searchEl = (row.elements || []).find((e) => e.type === 'search');
    const isNavBelow =
      activeDevice !== 'mobile' &&
      Boolean(navEl && (row.layout?.navPlacement === 'below' || navEl.props?.placement === 'below'));
    const isSearchBelow =
      activeDevice === 'mobile' &&
      Boolean(searchEl && searchEl.props?.mobileBehavior === 'below');

    const setNavPlacement = (placement: 'inline' | 'below') => {
      if (!navEl) return;
      updateHeaderRow(row.id, {
        layout: { ...row.layout, navPlacement: placement },
      });
      updateHeaderElement(row.id, navEl.id, {
        props: { ...(navEl.props || {}), placement },
      });
    };

    const zoneLists = zones.map((z) => {
      const list = getSlotElements(row, z.key).filter(
        (e) =>
          e.type !== 'menubar' &&
          !(isNavBelow && isNavElement(e)) &&
          !(isSearchBelow && e.type === 'search'),
      );
      return { ...z, items: list };
    });

    const isDraggingNav = Boolean(
      dragState && dragState.rowId === row.id && navEl && dragState.elementId === navEl.id,
    );
    const showBottomRowNode =
      (activeDevice !== 'mobile' && (isNavBelow || isDraggingNav)) || isSearchBelow;
    const bottomOpen = expandedZoneIds.bottom ?? false;
    const bottomDropKey = `${row.id}:bottom:header`;

    const menubarSelected =
      Boolean(
        menubarEl &&
          isRightSidebarOpen &&
          selectedTarget.type === 'element' &&
          selectedTarget.rowId === row.id &&
          selectedTarget.elementId === menubarEl.id,
      );
    const menubarOpen = expandedZoneIds.menubar ?? false;
    const mp = menubarEl?.props || {};
    const removedDrawerItems: string[] = Array.isArray(mp.removedDrawerItems) ? mp.removedDrawerItems : [];
    // Dedicated independent Menubar items (completely decoupled from Header Navbar blocks!)
    const allMenubarChildItems: Array<HeaderElement & { toggleKey: string }> = menubarEl
      ? [
          {
            id: 'el-menubar-search',
            type: 'menubar-search',
            name: 'Search Bar',
            isVisible: mp.showSearchInDrawer !== false,
            isLocked: false,
            props: mp,
            toggleKey: 'showSearchInDrawer',
          },
          {
            id: 'el-menubar-nav',
            type: 'menubar-nav',
            name: 'Navigation',
            isVisible: mp.showNavInDrawer !== false,
            isLocked: false,
            props: mp,
            toggleKey: 'showNavInDrawer',
          },
          {
            id: 'el-menubar-account',
            type: 'menubar-account',
            name: 'Account',
            isVisible: mp.showAccountInDrawer !== false,
            isLocked: false,
            props: mp,
            toggleKey: 'showAccountInDrawer',
          },
          {
            id: 'el-menubar-wishlist',
            type: 'menubar-wishlist',
            name: 'Wishlist',
            isVisible: mp.showWishlistInDrawer !== false,
            isLocked: false,
            props: mp,
            toggleKey: 'showWishlistInDrawer',
          },
          {
            id: 'el-menubar-cta',
            type: 'menubar-cta',
            name: 'Button',
            isVisible: mp.showCtaInDrawer !== false,
            isLocked: false,
            props: mp,
            toggleKey: 'showCtaInDrawer',
          },
        ]
      : [];
    const defaultDrawerOrder = ['el-menubar-search', 'el-menubar-nav', 'el-menubar-account', 'el-menubar-wishlist', 'el-menubar-cta'];
    const drawerOrder: string[] = Array.isArray(mp.drawerBlockOrder) && mp.drawerBlockOrder.length > 0
      ? [...mp.drawerBlockOrder, ...defaultDrawerOrder.filter((id) => !mp.drawerBlockOrder.includes(id))]
      : defaultDrawerOrder;
    const menubarChildItems = allMenubarChildItems
      .filter((item) => !removedDrawerItems.includes(item.id))
      .sort((a, b) => {
        const ai = drawerOrder.indexOf(a.id);
        const bi = drawerOrder.indexOf(b.id);
        return (ai === -1 ? 99 : ai) - (bi === -1 ? 99 : bi);
      });
    const deletedMenubarChildItems = allMenubarChildItems.filter((item) => removedDrawerItems.includes(item.id));

    return (
      <div style={{ display: 'flex', flexDirection: 'column', gap: '2px' }}>
        {zoneLists.map((z) => {
          const zoneOpen = expandedZoneIds[z.key] ?? false;
          const zoneDropKey = `${row.id}:${z.key}:header`;

          return (
            <div key={z.key} style={{ display: 'flex', flexDirection: 'column' }}>
              {/* Zone Folder Row matching Footer Group item */}
              <div
                onClick={() => toggleZoneExpand(z.key)}
                onDragOver={(e) => {
                  if (!dragState || dragState.rowId !== row.id) return;
                  e.preventDefault();
                  e.stopPropagation();
                  setDragOverSlot(zoneDropKey);
                }}
                onDragLeave={() => setDragOverSlot(null)}
                onDrop={(e) => {
                  e.preventDefault();
                  e.stopPropagation();
                  if (dragState && dragState.rowId === row.id) {
                    if (navEl && dragState.elementId === navEl.id && isNavBelow) {
                      setNavPlacement('inline');
                    }
                    moveHeaderElementZone(row.id, dragState.elementId, z.key, z.items.length, activeDevice);
                  }
                  setDragState(null);
                  setDragOverSlot(null);
                }}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: '7px',
                  padding: '6px 10px 6px 22px',
                  borderRadius: '6px',
                  cursor: 'pointer',
                  backgroundColor: dragOverSlot === zoneDropKey ? '#eff6ff' : 'transparent',
                  outline: dragOverSlot === zoneDropKey ? '1.5px dashed #2563eb' : 'none',
                }}
              >
                {zoneOpen ? (
                  <ChevronDown size={14} color="#64748b" />
                ) : (
                  <ChevronRight size={14} color="#64748b" />
                )}
                <Folder size={15} color="#64748b" />
                <span style={{ fontSize: '13px', fontWeight: 500, color: '#0f172a', flex: 1 }}>
                  {z.label}
                </span>
              </div>

              {zoneOpen && (
                <div
                  style={{ display: 'flex', flexDirection: 'column', minHeight: '28px' }}
                  onDragOver={(e) => {
                    if (!dragState || dragState.rowId !== row.id) return;
                    e.preventDefault();
                    e.dataTransfer.dropEffect = 'move';
                  }}
                  onDrop={(e) => {
                    if (!dragState || dragState.rowId !== row.id) return;
                    e.preventDefault();
                    e.stopPropagation();
                    if (navEl && dragState.elementId === navEl.id && isNavBelow) {
                      setNavPlacement('inline');
                    }
                    moveHeaderElementZone(row.id, dragState.elementId, z.key, z.items.length, activeDevice);
                    setDragState(null);
                    setDragOverSlot(null);
                  }}
                >
                  <HeaderDropLine
                    visible={Boolean(dragState)}
                    isDragOver={dragOverSlot === `${row.id}:${z.key}:0`}
                    indentPx={38}
                    onDragOver={(e) => {
                      if (!dragState || dragState.rowId !== row.id) return;
                      e.preventDefault();
                      e.stopPropagation();
                      setDragOverSlot(`${row.id}:${z.key}:0`);
                    }}
                    onDragLeave={() => setDragOverSlot(null)}
                    onDrop={(e) => {
                      e.preventDefault();
                      e.stopPropagation();
                      if (dragState && dragState.rowId === row.id) {
                        if (navEl && dragState.elementId === navEl.id && isNavBelow) {
                          setNavPlacement('inline');
                        }
                        moveHeaderElementZone(row.id, dragState.elementId, z.key, 0, activeDevice);
                      }
                      setDragState(null);
                      setDragOverSlot(null);
                    }}
                  />

                  {z.items.map((el, idx) => (
                    <React.Fragment key={el.id}>
                      {renderElementNode(row, el, 2, {
                        zoneKey: z.key,
                        index: idx,
                        onDropAt: (targetIdx) => {
                          if (dragState && dragState.rowId === row.id) {
                            if (navEl && dragState.elementId === navEl.id && isNavBelow) {
                              setNavPlacement('inline');
                            }
                            moveHeaderElementZone(row.id, dragState.elementId, z.key, targetIdx, activeDevice);
                          }
                          setDragState(null);
                          setDragOverSlot(null);
                        },
                      })}
                      <HeaderDropLine
                        visible={Boolean(dragState)}
                        isDragOver={dragOverSlot === `${row.id}:${z.key}:${idx + 1}`}
                        indentPx={38}
                        onDragOver={(e) => {
                          if (!dragState || dragState.rowId !== row.id) return;
                          e.preventDefault();
                          e.stopPropagation();
                          setDragOverSlot(`${row.id}:${z.key}:${idx + 1}`);
                        }}
                        onDragLeave={() => setDragOverSlot(null)}
                        onDrop={(e) => {
                          e.preventDefault();
                          e.stopPropagation();
                          if (dragState && dragState.rowId === row.id) {
                            if (navEl && dragState.elementId === navEl.id && isNavBelow) {
                              setNavPlacement('inline');
                            }
                            moveHeaderElementZone(row.id, dragState.elementId, z.key, idx + 1, activeDevice);
                          }
                          setDragState(null);
                          setDragOverSlot(null);
                        }}
                      />
                    </React.Fragment>
                  ))}

                  {/* Clean inline "+ Add block" matching Footer Reference */}
                  <RailDashedAddButton
                    compact
                    variant="inline"
                    indentPx={38}
                    label="Add block"
                    onClick={(e) => {
                      e.stopPropagation();
                      setFloatingPicker({
                        isOpen: true,
                        mode: 'block',
                        scope: 'zone',
                        rowId: row.id,
                        rowType: row.type,
                        zone: z.key,
                        targetLabel: z.label,
                        anchorRect: (e.currentTarget as HTMLElement).getBoundingClientRect(),
                      });
                    }}
                  />
                </div>
              )}
            </div>
          );
        })}

        {/* Dedicated Bottom Row Zone (appears when Navigation is placed Below or while dragging Navigation) */}
        {showBottomRowNode && (
          <div style={{ display: 'flex', flexDirection: 'column', marginTop: '2px' }}>
            <div
              onClick={() => toggleZoneExpand('bottom')}
              onDragOver={(e) => {
                if (!isDraggingNav) return;
                e.preventDefault();
                e.stopPropagation();
                setDragOverSlot(bottomDropKey);
              }}
              onDragLeave={() => setDragOverSlot((prev) => (prev === bottomDropKey ? null : prev))}
              onDrop={(e) => {
                e.preventDefault();
                e.stopPropagation();
                if (isDraggingNav) {
                  setNavPlacement('below');
                  setExpandedZoneIds((prev) => ({ ...prev, bottom: true }));
                }
                setDragState(null);
                setDragOverSlot(null);
              }}
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: '7px',
                padding: '6px 10px 6px 22px',
                borderRadius: '6px',
                cursor: 'pointer',
                backgroundColor: dragOverSlot === bottomDropKey ? '#eff6ff' : 'transparent',
                outline:
                  dragOverSlot === bottomDropKey
                    ? '1.5px dashed #2563eb'
                    : isDraggingNav && !isNavBelow
                    ? '1px dashed #93c5fd'
                    : 'none',
              }}
            >
              {bottomOpen ? (
                <ChevronDown size={14} color="#64748b" />
              ) : (
                <ChevronRight size={14} color="#64748b" />
              )}
              <Folder size={15} color={isNavBelow ? '#2563eb' : '#64748b'} />
              <span style={{ fontSize: '13px', fontWeight: 500, color: '#0f172a', flex: 1 }}>
                Bottom Row
              </span>
              <span
                style={{
                  fontSize: '10px',
                  fontWeight: 600,
                  color: '#2563eb',
                  backgroundColor: '#eff6ff',
                  padding: '1px 6px',
                  borderRadius: '999px',
                }}
              >
                Below
              </span>
            </div>

            {bottomOpen && (
              <div style={{ display: 'flex', flexDirection: 'column' }}>
                {isNavBelow && navEl && renderElementNode(row, navEl, 2)}
                {isSearchBelow && searchEl && renderElementNode(row, searchEl, 2)}
              </div>
            )}
          </div>
        )}

        {/* Dedicated Expandable Menubar Drawer Tree Node */}
        {menubarEl && (
          <div style={{ display: 'flex', flexDirection: 'column', marginTop: '2px' }}>
            <RailBlockRow
              label={menubarEl.name || 'Menubar'}
              icon={<PanelLeftOpen size={15} />}
              isSelected={menubarSelected}
              isHidden={menubarEl.isVisible === false}
              isGroup
              isExpanded={menubarOpen}
              depth={1}
              isLocked={false}
              onClick={() => openElementSettings(row.id, menubarEl)}
              onToggleExpand={() => toggleZoneExpand('menubar')}
              onToggleVisibility={() => toggleHeaderElementVisibility(row.id, menubarEl.id)}
              onDuplicate={() => duplicateHeaderElement(row.id, menubarEl.id)}
              onDelete={() => deleteHeaderElement(row.id, menubarEl.id)}
            />
            {menubarOpen && (
              <div
                style={{ display: 'flex', flexDirection: 'column' }}
                onDragOver={(e) => {
                  if (!draggingMenubarId) return;
                  e.preventDefault();
                  e.dataTransfer.dropEffect = 'move';
                }}
                onDrop={(e) => {
                  if (!draggingMenubarId || !menubarEl) return;
                  e.preventDefault();
                  e.stopPropagation();
                  const visibleIds = menubarChildItems.map((it) => it.id);
                  const remaining = visibleIds.filter((id) => id !== draggingMenubarId);
                  const nextVisibleOrder = [...remaining, draggingMenubarId];
                  const nextOrder = [
                    ...nextVisibleOrder,
                    ...drawerOrder.filter((id) => !nextVisibleOrder.includes(id)),
                  ];
                  updateHeaderElement(row.id, menubarEl.id, {
                    props: { ...mp, drawerBlockOrder: nextOrder },
                  });
                  setDraggingMenubarId(null);
                  setDragOverMenubarSlot(null);
                }}
              >
                {menubarChildItems.map((child) => {
                  const IconComp = getElementIcon(child.type);
                  const isChildSelected =
                    isRightSidebarOpen &&
                    selectedTarget.type === 'element' &&
                    selectedTarget.rowId === row.id &&
                    selectedTarget.elementId === child.id;
                  const showMbBefore =
                    Boolean(draggingMenubarId && draggingMenubarId !== child.id) &&
                    dragOverMenubarSlot?.id === child.id &&
                    dragOverMenubarSlot?.pos === 'before';
                  const showMbAfter =
                    Boolean(draggingMenubarId && draggingMenubarId !== child.id) &&
                    dragOverMenubarSlot?.id === child.id &&
                    dragOverMenubarSlot?.pos === 'after';
                  const mbLine = (edge: 'top' | 'bottom') => (
                    <div
                      aria-hidden="true"
                      style={{
                        position: 'absolute',
                        [edge]: 0,
                        left: '40px',
                        right: '8px',
                        height: '2px',
                        backgroundColor: '#2563eb',
                        borderRadius: '2px',
                        zIndex: 20,
                        pointerEvents: 'none',
                      }}
                    >
                      <span
                        style={{
                          position: 'absolute',
                          left: 0,
                          width: '6px',
                          height: '6px',
                          borderRadius: '50%',
                          backgroundColor: '#2563eb',
                          transform: 'translate(-50%, -2px)',
                        }}
                      />
                    </div>
                  );
                  return (
                    <div key={`menubar-child-${child.id}`} style={{ position: 'relative' }}>
                      {showMbBefore && mbLine('top')}
                      <RailBlockRow
                        label={child.name}
                        icon={<IconComp size={15} />}
                        isSelected={isChildSelected}
                        isHidden={child.isVisible === false}
                        depth={2}
                        draggable
                        isDragging={draggingMenubarId === child.id}
                        onDragStart={(e) => {
                          e.stopPropagation();
                          e.dataTransfer.setData('text/plain', `menubar:${child.id}`);
                          e.dataTransfer.effectAllowed = 'move';
                          setDraggingMenubarId(child.id);
                        }}
                        onDragEnd={() => {
                          setDraggingMenubarId(null);
                          setDragOverMenubarSlot(null);
                        }}
                        onDragOver={(e) => {
                          if (!draggingMenubarId || draggingMenubarId === child.id) return;
                          e.preventDefault();
                          e.stopPropagation();
                          e.dataTransfer.dropEffect = 'move';
                          const rect = (e.currentTarget as HTMLElement).getBoundingClientRect();
                          const pos: 'before' | 'after' = e.clientY - rect.top < rect.height / 2 ? 'before' : 'after';
                          setDragOverMenubarSlot((prev) =>
                            prev?.id === child.id && prev?.pos === pos ? prev : { id: child.id, pos },
                          );
                        }}
                        onDrop={(e) => {
                          if (!draggingMenubarId || draggingMenubarId === child.id || !menubarEl) return;
                          e.preventDefault();
                          e.stopPropagation();
                          const rect = (e.currentTarget as HTMLElement).getBoundingClientRect();
                          const pos: 'before' | 'after' = e.clientY - rect.top < rect.height / 2 ? 'before' : 'after';
                          const visibleIds = menubarChildItems.map((it) => it.id);
                          const withoutDragged = visibleIds.filter((id) => id !== draggingMenubarId);
                          const anchorIdx = withoutDragged.indexOf(child.id);
                          if (anchorIdx !== -1) {
                            const insertIdx = pos === 'before' ? anchorIdx : anchorIdx + 1;
                            withoutDragged.splice(insertIdx, 0, draggingMenubarId);
                            const nextOrder = [
                              ...withoutDragged,
                              ...drawerOrder.filter((id) => !withoutDragged.includes(id)),
                            ];
                            updateHeaderElement(row.id, menubarEl.id, {
                              props: { ...mp, drawerBlockOrder: nextOrder },
                            });
                          }
                          setDraggingMenubarId(null);
                          setDragOverMenubarSlot(null);
                        }}
                        onClick={() => openElementSettings(row.id, child)}
                        onToggleVisibility={() => {
                          if (menubarEl) {
                            updateHeaderElement(row.id, menubarEl.id, {
                              props: { ...mp, [child.toggleKey]: !child.isVisible },
                            });
                          }
                        }}
                        onDelete={() => {
                          if (menubarEl) {
                            const nextRemoved = removedDrawerItems.includes(child.id)
                              ? removedDrawerItems
                              : [...removedDrawerItems, child.id];
                            updateHeaderElement(row.id, menubarEl.id, {
                              props: {
                                ...mp,
                                [child.toggleKey]: false,
                                removedDrawerItems: nextRemoved,
                              },
                            });
                            if (isChildSelected) {
                              selectTarget({
                                type: 'element',
                                editorType: 'header',
                                rowId: row.id,
                                elementId: menubarEl.id,
                                elementType: 'menubar',
                              });
                            }
                          }
                        }}
                      />
                      {showMbAfter && mbLine('bottom')}
                    </div>
                  );
                })}
                {deletedMenubarChildItems.length > 0 && (
                  <RailDashedAddButton
                    compact
                    variant="inline"
                    indentPx={38}
                    label="Add block"
                    onClick={(e) => {
                      e.stopPropagation();
                      setFloatingPicker({
                        isOpen: true,
                        mode: 'block',
                        scope: 'menubar',
                        rowId: row.id,
                        rowType: row.type,
                        targetLabel: 'Menubar',
                        anchorRect: (e.currentTarget as HTMLElement).getBoundingClientRect(),
                      });
                    }}
                  />
                )}
              </div>
            )}
          </div>
        )}
      </div>
    );
  };

  const hasPrimaryNavbar = normalizedRows.some((r) => r.type === 'primary-nav');

  return (
    <div style={{ display: 'flex', flexDirection: 'column', height: '100%', backgroundColor: '#ffffff', position: 'relative' }}>
      {/* Clean Scrollable Tree with Smooth @dnd-kit Section Reordering */}
      <div style={{ flex: 1, overflowY: 'auto', padding: '10px 6px 24px', display: 'flex', flexDirection: 'column', gap: '2px' }}>
        <DndContext
          sensors={rowSensors}
          collisionDetection={closestCenter}
          modifiers={[restrictToVerticalAxis, restrictToParentElement]}
          onDragStart={handleRowDragStart}
          onDragEnd={handleRowDragEnd}
          onDragCancel={handleRowDragCancel}
        >
          <SortableContext
            items={normalizedRows.map((r) => r.id)}
            strategy={verticalListSortingStrategy}
          >
            {normalizedRows.map((row) => {
              const isExpanded = activeDragRowId ? false : (expandedRowIds[row.id] ?? false);
              const isRowSelected =
                isRightSidebarOpen &&
                selectedTarget.type === 'row' &&
                selectedTarget.editorType === 'header' &&
                selectedTarget.rowId === row.id;
              const isRowHovered = hoveredRowId === row.id;
              const isRowMenuOpen = openRowMenuId === row.id;
              const RowIcon = getRowIcon(row.type);
              const isRowLocked = row.type === 'primary-nav' || Boolean(row.isLocked);
              const isFlatRow = row.type === 'announcement' || row.type === 'custom-section';

              return (
                <SortableHeaderRowShell
                  key={row.id}
                  rowId={row.id}
                  isDraggingGlobal={Boolean(activeDragRowId)}
                >
                  {({ setHandleRef, handleAttributes, handleListeners, isDragging: isRowDragging }) => (
                    <>
                      {/* Root Section Item with Smooth Drag Handle */}
                      <div
                        ref={(el) => {
                          rowRefs.current[row.id] = el;
                        }}
                        onMouseEnter={() => setHoveredRowId(row.id)}
                        onMouseLeave={() => setHoveredRowId(null)}
                        onClick={() => {
                          if (activeDragRowId) return;
                          openRowSettings(row.id);
                          scrollPreviewToHeaderSection(row.id);
                        }}
                        style={{
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'space-between',
                          padding: '8px 10px',
                          borderRadius: '6px',
                          backgroundColor: isRowDragging
                            ? '#eff6ff'
                            : isRowSelected
                            ? EDITOR_CHROME_COLORS.accentTint
                            : isRowHovered
                            ? EDITOR_CHROME_COLORS.surfaceSubtle
                            : 'transparent',
                          borderLeft: isRowSelected
                            ? `3px solid ${EDITOR_CHROME_COLORS.accent}`
                            : '3px solid transparent',
                          color: isRowSelected ? EDITOR_CHROME_COLORS.accentDark : EDITOR_CHROME_COLORS.textPrimary,
                          cursor: 'pointer',
                          transition: 'background-color 0.12s ease',
                        }}
                      >
                        <div style={{ display: 'flex', alignItems: 'center', gap: '7px', minWidth: 0, flex: 1 }}>
                          {isFlatRow ? (
                            <span style={{ width: '15px', flexShrink: 0 }} aria-hidden="true" />
                          ) : (
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                toggleRowExpand(row.id);
                              }}
                              style={{
                                border: 'none',
                                background: 'none',
                                padding: 0,
                                color: EDITOR_CHROME_COLORS.textMuted,
                                display: 'flex',
                                cursor: 'pointer',
                              }}
                            >
                              {isExpanded ? <ChevronDown size={15} /> : <ChevronRight size={15} />}
                            </button>
                          )}
                          <span
                            ref={setHandleRef}
                            {...handleAttributes}
                            {...handleListeners}
                            onPointerDown={(e) => {
                              // Immediately collapse all open trees when holding the drag icon
                              setExpandedRowIds({});
                              handleListeners?.onPointerDown?.(e);
                            }}
                            onClick={(e) => e.stopPropagation()}
                            title="Hold & drag to reorder"
                            style={{
                              width: '18px',
                              height: '18px',
                              display: 'inline-flex',
                              alignItems: 'center',
                              justifyContent: 'center',
                              flexShrink: 0,
                              cursor: isRowDragging ? 'grabbing' : 'grab',
                              touchAction: 'none',
                              color: isRowHovered || isRowSelected ? EDITOR_CHROME_COLORS.accent : EDITOR_CHROME_COLORS.textMuted,
                            }}
                          >
                            {isRowHovered || isRowDragging ? (
                              <GripVertical size={16} />
                            ) : (
                              <RowIcon size={16} />
                            )}
                          </span>
                  <span
                    style={{
                      fontSize: '13.5px',
                      fontWeight: 600,
                      overflow: 'hidden',
                      textOverflow: 'ellipsis',
                      whiteSpace: 'nowrap',
                      opacity: row.isVisible === false ? 0.5 : 1,
                    }}
                  >
                    {row.name}
                  </span>
                </div>

                {/* Locked row (Header Navbar): show ONLY Lock icon on hover */}
                {isRowLocked ? (
                  isRowHovered ? (
                    <div
                      onClick={(e) => e.stopPropagation()}
                      title="Header Navbar is locked"
                      style={{ display: 'flex', alignItems: 'center', color: '#94a3b8', padding: '2px', flexShrink: 0 }}
                    >
                      <Lock size={13} />
                    </div>
                  ) : null
                ) : (
                  /* Unlocked rows: show ONLY Eye, Delete, and Three-dot More menu on hover */
                  <div
                    style={{
                      display: isRowHovered || isRowMenuOpen || row.isVisible === false ? 'flex' : 'none',
                      alignItems: 'center',
                      gap: '2px',
                      flexShrink: 0,
                      position: 'relative',
                    }}
                    onClick={(e) => e.stopPropagation()}
                  >
                    <button
                      type="button"
                      title={row.isVisible === false ? 'Show section' : 'Hide section'}
                      onClick={() => toggleHeaderRowVisibility(row.id)}
                      style={{
                        border: 'none',
                        background: 'transparent',
                        color: row.isVisible === false ? '#94a3b8' : EDITOR_CHROME_COLORS.textMuted,
                        padding: '4px',
                        borderRadius: '4px',
                        cursor: 'pointer',
                        display: 'flex',
                      }}
                    >
                      {row.isVisible === false ? <EyeOff size={14} /> : <Eye size={14} />}
                    </button>
                    {(isRowHovered || isRowMenuOpen) && (
                      <button
                        type="button"
                        title="Delete section"
                        onClick={() => deleteHeaderRow(row.id)}
                        style={{
                          border: 'none',
                          background: 'transparent',
                          color: EDITOR_CHROME_COLORS.danger,
                          padding: '4px',
                          borderRadius: '4px',
                          cursor: 'pointer',
                          display: 'flex',
                        }}
                      >
                        <Trash2 size={14} />
                      </button>
                    )}
                    {(isRowHovered || isRowMenuOpen) && (
                      <div style={{ position: 'relative' }}>
                        <button
                          type="button"
                          title="More actions"
                          onClick={() => setOpenRowMenuId(isRowMenuOpen ? null : row.id)}
                          style={{
                            border: 'none',
                            background: isRowMenuOpen ? '#e2e8f0' : 'transparent',
                            color: EDITOR_CHROME_COLORS.textMuted,
                            padding: '4px',
                            borderRadius: '4px',
                            cursor: 'pointer',
                            display: 'flex',
                          }}
                        >
                          <MoreVertical size={14} />
                        </button>
                        {isRowMenuOpen && (
                          <div
                            onMouseLeave={() => setOpenRowMenuId(null)}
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
                            <button
                              type="button"
                              onClick={() => {
                                setOpenRowMenuId(null);
                                duplicateHeaderRow(row.id);
                              }}
                              style={{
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
                              }}
                            >
                              <Copy size={13} /> <span>Duplicate</span>
                            </button>
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                )}
              </div>

              {/* Section Body (Announcement Bar & Custom Code are flat single items) */}
              {!isFlatRow && isExpanded && (
                <div style={{ marginTop: '2px' }}>
                  {row.type === 'primary-nav' ? (
                    renderPrimaryZones(row)
                  ) : (
                    <div style={{ display: 'flex', flexDirection: 'column' }}>
                      {(row.elements || []).map((el) => renderElementNode(row, el, 1))}
                      <RailDashedAddButton
                        compact
                        variant="inline"
                        indentPx={24}
                        label="Add block"
                        onClick={(e) => {
                          e.stopPropagation();
                          setFloatingPicker({
                            isOpen: true,
                            mode: 'block',
                            scope: 'row',
                            rowId: row.id,
                            rowType: row.type,
                            zone: 'left',
                            targetLabel: row.name,
                            anchorRect: (e.currentTarget as HTMLElement).getBoundingClientRect(),
                          });
                        }}
                      />
                    </div>
                  )}
                </div>
              )}
                    </>
                  )}
                </SortableHeaderRowShell>
              );
            })}
          </SortableContext>

          <DragOverlay dropAnimation={{ duration: 180, easing: 'cubic-bezier(0.2, 0, 0, 1)' }}>
            {activeDragRow ? (() => {
              const ActiveIcon = getRowIcon(activeDragRow.type);
              return (
                <div
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: '8px',
                    padding: '9px 12px',
                    borderRadius: '8px',
                    backgroundColor: '#ffffff',
                    border: '1.5px solid #2563eb',
                    boxShadow: '0 14px 32px rgba(15, 23, 42, 0.16), 0 4px 10px rgba(37, 99, 235, 0.14)',
                    color: '#0f172a',
                    cursor: 'grabbing',
                  }}
                >
                  <GripVertical size={15} color="#2563eb" />
                  <ActiveIcon size={15} color="#2563eb" />
                  <span style={{ fontSize: '13.5px', fontWeight: 600 }}>{activeDragRow.name}</span>
                </div>
              );
            })() : null}
          </DragOverlay>
        </DndContext>

        {/* Clean Single Inline Add Section Trigger -> Floating Picker */}
        <div style={{ marginTop: '4px', paddingLeft: '4px' }}>
          <RailDashedAddButton
            variant="inline"
            indentPx={10}
            label="Add section"
            onClick={(e) => {
              e.stopPropagation();
              setFloatingPicker({
                isOpen: true,
                mode: 'section',
                scope: 'section',
                targetLabel: 'Header',
                anchorRect: (e.currentTarget as HTMLElement).getBoundingClientRect(),
              });
            }}
          />
        </div>
      </div>

      {/* Reusable Floating Add Section / Add Block Widget */}
      <FloatingAddPicker
        isOpen={floatingPicker.isOpen}
        mode={floatingPicker.mode}
        title={floatingPicker.mode === 'section' ? 'Add Header Section' : 'Add Block'}
        contextLabel={floatingPicker.targetLabel}
        anchorRect={floatingPicker.anchorRect}
        onClose={() => setFloatingPicker((prev) => ({ ...prev, isOpen: false }))}
        items={(() => {
          if (floatingPicker.mode === 'section') {
            return HEADER_SECTION_CATALOG.map((sec) => {
              const disabled = Boolean(sec.singleton && hasPrimaryNavbar);
              const Icon = getRowIcon(sec.type);
              return {
                id: sec.type,
                label: sec.name,
                description: sec.description,
                disabled,
                badge: disabled ? 'Added' : 'Add',
                icon: <Icon size={16} />,
              } satisfies FloatingAddPickerItem;
            });
          }

          if (floatingPicker.scope === 'menubar') {
            const primaryRow = normalizedRows.find((r) => r.id === floatingPicker.rowId);
            const mbEl = primaryRow?.elements.find((el) => el.type === 'menubar');
            const mp = mbEl?.props || {};
            const removed: string[] = Array.isArray(mp.removedDrawerItems) ? mp.removedDrawerItems : [];
            const catalog = [
              { id: 'el-menubar-search', type: 'menubar-search', label: 'Search Bar', description: 'Live search input inside the drawer.' },
              { id: 'el-menubar-nav', type: 'menubar-nav', label: 'Navigation', description: 'Synced or custom menu links inside the drawer.' },
              { id: 'el-menubar-account', type: 'menubar-account', label: 'Account', description: 'Quick link to customer account.' },
              { id: 'el-menubar-wishlist', type: 'menubar-wishlist', label: 'Wishlist', description: 'Quick link to saved wishlist.' },
              { id: 'el-menubar-cta', type: 'menubar-cta', label: 'Button', description: 'Primary call-to-action button at bottom.' },
            ];
            return catalog
              .filter((c) => removed.includes(c.id))
              .map((c) => {
                const Icon = getElementIcon(c.type);
                return {
                  id: c.id,
                  label: c.label,
                  description: c.description,
                  icon: <Icon size={16} />,
                } satisfies FloatingAddPickerItem;
              });
          }

          const ANNOUNCEMENT_ALLOWED = new Set([
            'text',
            'cta',
            'icon-custom',
            'social-links',
            'localization',
            'divider',
            'spacer',
            'group',
          ]);

          return HEADER_BLOCK_CATALOG.filter((b) => {
            if (floatingPicker.scope === 'group' && b.type === 'group') return false;
            if (
              floatingPicker.scope === 'row' &&
              floatingPicker.rowType === 'announcement' &&
              !ANNOUNCEMENT_ALLOWED.has(b.type)
            ) {
              return false;
            }
            return true;
          }).map((b) => {
            const Icon = getElementIcon(b.type);
            return {
              id: b.type,
              label: b.label,
              description: b.description,
              category: b.category,
              icon: <Icon size={16} />,
            } satisfies FloatingAddPickerItem;
          });
        })()}
        onSelect={(item) => {
          if (floatingPicker.mode === 'section') {
            const sec = HEADER_SECTION_CATALOG.find((s) => s.type === item.id);
            if (!sec) return;
            addHeaderRow(sec.type, sec.name);
            setRightSidebarOpen(true);
            return;
          }

          if (floatingPicker.scope === 'menubar' && floatingPicker.rowId) {
            const primaryRow = normalizedRows.find((r) => r.id === floatingPicker.rowId);
            const mbEl = primaryRow?.elements.find((el) => el.type === 'menubar');
            if (!mbEl) return;
            const mp = mbEl.props || {};
            const removed: string[] = Array.isArray(mp.removedDrawerItems) ? mp.removedDrawerItems : [];
            const toggleMap: Record<string, string> = {
              'el-menubar-search': 'showSearchInDrawer',
              'el-menubar-nav': 'showNavInDrawer',
              'el-menubar-account': 'showAccountInDrawer',
              'el-menubar-wishlist': 'showWishlistInDrawer',
              'el-menubar-cta': 'showCtaInDrawer',
            };
            const typeMap: Record<string, string> = {
              'el-menubar-search': 'menubar-search',
              'el-menubar-nav': 'menubar-nav',
              'el-menubar-account': 'menubar-account',
              'el-menubar-wishlist': 'menubar-wishlist',
              'el-menubar-cta': 'menubar-cta',
            };
            const toggleKey = toggleMap[item.id];
            updateHeaderElement(floatingPicker.rowId, mbEl.id, {
              props: {
                ...mp,
                ...(toggleKey ? { [toggleKey]: true } : {}),
                removedDrawerItems: removed.filter((id) => id !== item.id),
              },
            });
            selectTarget({
              type: 'element',
              editorType: 'header',
              rowId: floatingPicker.rowId,
              elementId: item.id,
              elementType: typeMap[item.id] as any,
            });
            setRightSidebarOpen(true);
            return;
          }

          if (!floatingPicker.rowId) return;
          const block = HEADER_BLOCK_CATALOG.find((b) => b.type === item.id);
          if (!block) return;
          addHeaderElement(
            floatingPicker.rowId,
            block.type,
            block.label,
            JSON.parse(JSON.stringify(block.defaultProps)),
            floatingPicker.zone || block.defaultZone,
            floatingPicker.parentGroupId,
          );
          setRightSidebarOpen(true);
        }}
      />
    </div>
  );
};

export default ComponentTreePanel;
