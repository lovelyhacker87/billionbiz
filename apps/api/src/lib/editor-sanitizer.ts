/**
 * Server-side sanitizer for merchant-authored CSS & HTML inside StoreProjectManifest
 * (per billionbiz-editor-blueprint Layer 0.3 & Layer 8.1 security mandate).
 *
 * Strips executable vectors while preserving safe visual styling and markup.
 */

const MAX_CSS_LENGTH = 64_000;
const MAX_HTML_LENGTH = 128_000;

export function sanitizeCustomCss(raw: string): string {
  if (!raw) return '';
  let css = raw.slice(0, MAX_CSS_LENGTH);
  // Strip @import / @charset directives (external data exfiltration / stylesheet injection)
  css = css.replace(/@import\b[^;]*;?/gi, '');
  css = css.replace(/@charset\b[^;]*;?/gi, '');
  // Strip legacy IE / scriptable URL schemes inside url(...) or property values
  css = css.replace(/expression\s*\([^)]*\)/gi, '');
  css = css.replace(/behavior\s*:[^;}]*/gi, '');
  css = css.replace(/-moz-binding\s*:[^;}]*/gi, '');
  css = css.replace(/javascript\s*:/gi, '');
  css = css.replace(/vbscript\s*:/gi, '');
  css = css.replace(/data\s*:\s*text\/html/gi, '');
  return css;
}

export function sanitizeCustomHtml(raw: string): string {
  if (!raw) return '';
  let html = raw.slice(0, MAX_HTML_LENGTH);
  // Remove executable / plugin elements completely
  html = html.replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi, '');
  html = html.replace(/<script\b[^>]*\/?>/gi, '');
  html = html.replace(/<(object|embed|applet|base|meta|link)\b[^>]*>[\s\S]*?<\/\1>/gi, '');
  html = html.replace(/<(object|embed|applet|base|meta|link)\b[^>]*\/?>/gi, '');
  // Strip inline event handlers (onclick=, onerror=, onload=, etc.)
  html = html.replace(/\s+on[a-z]+\s*=\s*(?:"[^"]*"|'[^']*'|[^\s>]+)/gi, '');
  // Neutralize javascript:/vbscript:/data:text/html URIs in href/src/action/formaction
  html = html.replace(
    /(\b(?:href|src|action|formaction|xlink:href)\s*=\s*["']?)\s*(?:javascript|vbscript|data\s*:\s*text\/html)\s*:[^"'>\s]*/gi,
    '$1#',
  );
  return html;
}

const CSS_KEYS = new Set(['customCss', 'scopedCss', 'css']);
const HTML_KEYS = new Set(['customHtml', 'html', 'bodyHtml', 'descriptionHtml']);

/** Recursively walks a manifest JSON value and sanitizes any custom CSS/HTML fields in place (cloned). */
export function sanitizeManifestValue<T>(value: T): T {
  if (value === null || value === undefined || typeof value !== 'object') {
    return value;
  }
  if (Array.isArray(value)) {
    return value.map((item) => sanitizeManifestValue(item)) as unknown as T;
  }
  const out: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
    if (typeof v === 'string' && CSS_KEYS.has(k)) {
      out[k] = sanitizeCustomCss(v);
    } else if (typeof v === 'string' && HTML_KEYS.has(k)) {
      out[k] = sanitizeCustomHtml(v);
    } else if (v && typeof v === 'object') {
      out[k] = sanitizeManifestValue(v);
    } else {
      out[k] = v;
    }
  }
  return out as T;
}
