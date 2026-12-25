import { useEffect } from 'react';
import { BrowserRouter, Route, Routes } from 'react-router-dom';
import EditorLayout from '../../static-editor/pages/editor/EditorLayout';
import '../../static-editor/staticEditorTokens.css';

export interface StaticEditorStoreInfo {
  name: string;
  slug: string;
  domain: string;
}

declare global {
  interface Window {
    __BILLIONBIZ_ACTIVE_STORE__?: StaticEditorStoreInfo;
  }
}

/**
 * Mounts the exact /editor from old/billionbiz-static inside its own
 * react-router-dom Router so 100% of navigation, panels, header editor,
 * footer editor, PDP editor, /editor/design, /editor/brand, and /editor/settings
 * work verbatim — while EditorCanvas previews the REAL apps/storefront project.
 */
export function StaticEditorMount({ store }: { store: StaticEditorStoreInfo }) {
  useEffect(() => {
    window.__BILLIONBIZ_ACTIVE_STORE__ = store;
    return () => {
      window.__BILLIONBIZ_ACTIVE_STORE__ = undefined;
    };
  }, [store]);

  // Synchronously set before first render so EditorCanvas iframe gets real store slug immediately
  if (typeof window !== 'undefined') {
    window.__BILLIONBIZ_ACTIVE_STORE__ = store;
  }

  return (
    <div className="bb-static-editor-root">
      <BrowserRouter>
        <Routes>
          <Route path="/editor/:tab" element={<EditorLayout />} />
          <Route path="/editor/*" element={<EditorLayout />} />
          <Route path="/editor" element={<EditorLayout />} />
          <Route path="*" element={<EditorLayout />} />
        </Routes>
      </BrowserRouter>
    </div>
  );
}
