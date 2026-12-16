/**
 * Shared rules the generated sheet does not carry. Every rule is nested under `.mjc-ui` and uses tokens only.
 */
export const COLLAB_UI_EXTRA_CSS = `
.mjc-ui {
  flex: 1 1 0;
  font-family: var(--mj-font-family);
  color-scheme: light;
}
[data-theme="dark"] .mjc-ui,
.mjc-ui[data-theme="dark"] {
  color-scheme: dark;
}
.mjc-ui .workspace:has(> mjc-space-assistant-panel > main.main-pane.flush) > :not(mjc-space-assistant-panel):not(mjc-dec11-home) {
  /* On a phone the Assistant replaces the current view instead of sitting beside it. */
  display: none;
}
.mjc-ui .workspace:has(> mjc-space-assistant-panel > main.main-pane.flush) > mjc-dec11-home > :not(nav.phone-nav) {
  /* Keep Home's phone bottom nav reachable so narrow users are never trapped inside Assistant. */
  display: none;
}

/*
 * INTERIM CSS PIERCE: full-bleed layout and compact unified composer for MJ's <mj-conversation-chat-area>.
 * 1. Workaround & limits: overrides internal DOM classes (.chat-area, .chat-messages-*, .message-input-*)
 *    inside '@memberjunction/ng-conversations' 'mj-conversation-chat-area' so Collaboration spaces fill
 *    '.chat-col' and present a compact full-bleed composer; coupled to internal MJ DOM class names and
 *    may break if those template classes change upstream.
 * 2. Date checked against upstream: 2026-12-15 (inspected '@memberjunction/ng-conversations' 6.3.0-edge.1
 *    'conversation-chat-area.component.ts' in MemberJunction/MJ: exposes behavior inputs only, no layout/density mode or chat container/composer styling tokens).
 * 3. Upstream tracking: MemberJunction/MJ upstream feature request (not yet filed) to expose compact/full-bleed host mode inputs or CSS custom properties on <mj-conversation-chat-area>.
 * 4. Removal plan: when upgrading to an '@memberjunction/ng-conversations' release that exposes layout/composer inputs or CSS tokens, bind those on <mj-conversation-chat-area> in 'space-chat.component.ts' and delete this pierce block (through .send-button-icon rule).
 */
.mjc-ui .chat-col mj-conversation-chat-area {
  display: flex;
  flex-direction: column;
  flex: 1 1 0;
  width: 100%;
  height: 100%;
  min-height: 0;
  min-width: 0;
  background: var(--mj-bg-surface);
}
.mjc-ui .chat-col mj-conversation-chat-area .chat-area,
.mjc-ui .chat-col mj-conversation-chat-area .chat-messages-pane {
  width: 100%;
  height: 100%;
  min-height: 0;
  padding: 0;
  gap: 0;
  background: var(--mj-bg-surface);
}
.mjc-ui .chat-col mj-conversation-chat-area .chat-content-area,
.mjc-ui .chat-col mj-conversation-chat-area .chat-messages-wrapper {
  flex: 1 1 0;
  width: 100%;
  min-height: 0;
  padding: 0;
  gap: 0;
  background: var(--mj-bg-surface);
}
.mjc-ui .chat-col mj-conversation-chat-area .chat-messages-container {
  flex: 1 1 0;
  width: 100%;
  max-width: none;
  min-height: 0;
  overflow-y: auto;
  overflow-x: hidden;
  background: var(--mj-bg-surface);
}
.mjc-ui .chat-col mj-conversation-chat-area .message-list-container {
  width: 100%;
  padding: var(--mj-space-4) var(--mj-space-6) var(--mj-space-6);
  display: flex;
  flex-direction: column;
  gap: var(--mj-space-3);
  background: var(--mj-bg-surface);
}
.mjc-ui .chat-col mj-conversation-chat-area .message-list-container > * {
  width: 100%;
}
.mjc-ui .chat-col mj-conversation-chat-area .mjc-msg-slot {
  display: flex;
  flex-direction: column;
  gap: var(--mj-space-3);
  width: 100%;
}
.mjc-ui .chat-col mj-conversation-chat-area .chat-input-container {
  flex: none;
  width: 100%;
  max-width: none;
  background: var(--mj-bg-surface);
  border-top: 1px solid var(--mj-border-subtle);
  /* Reserve right margin outside the rounded composer card so Explorer's floating chat button never overlaps it or its Send button. */
  padding: var(--mj-space-2) calc(var(--mj-space-6) + 64px) var(--mj-space-2-5) var(--mj-space-6);
}
.mjc-ui .workspace:has(> mjc-space-assistant-panel > aside.assistant-panel) .chat-col mj-conversation-chat-area .chat-input-container {
  padding-right: var(--mj-space-6);
}
.mjc-ui .chat-col mj-conversation-chat-area .chat-composer-extra,
.mjc-ui .chat-col mj-conversation-chat-area .message-input-container-wrapper {
  width: 100%;
  max-width: none;
}
.mjc-ui .chat-col mj-conversation-chat-area .chat-composer-extra {
  margin-bottom: 0;
  border: 1px solid var(--mj-border-strong);
  border-bottom: 0;
  border-radius: var(--mj-radius-lg) var(--mj-radius-lg) 0 0;
  background: var(--mj-bg-surface);
  overflow: hidden;
}
.mjc-ui .chat-col mj-conversation-chat-area .message-input-container-wrapper {
  border: 1px solid var(--mj-border-strong);
  border-top: 0;
  border-radius: 0 0 var(--mj-radius-lg) var(--mj-radius-lg);
  background: var(--mj-bg-surface);
  overflow: visible;
}
.mjc-ui .chat-col mj-conversation-chat-area .message-input-wrapper,
.mjc-ui .chat-col mj-conversation-chat-area .message-input-box-container {
  border: 0;
  border-radius: 0;
  box-shadow: none;
  background: transparent;
}
.mjc-ui .chat-col mj-conversation-chat-area .message-input-box-container:focus-within {
  border: 0;
  box-shadow: none;
}
.mjc-ui .chat-col mj-conversation-chat-area .input-wrapper {
  padding: var(--mj-space-1) var(--mj-space-1-5);
}
.mjc-ui .chat-col mj-conversation-chat-area .mention-editor {
  min-height: 36px;
  max-height: 140px;
  padding: var(--mj-space-1-5) var(--mj-space-2-5);
  font-size: var(--mj-text-base);
  line-height: 1.45;
}
.mjc-ui .chat-col mj-conversation-chat-area .message-input-box-textarea {
  min-height: 36px;
  max-height: 140px;
  padding: var(--mj-space-1-5) var(--mj-space-2-5);
  font-size: var(--mj-text-base);
  line-height: 1.45;
}
.mjc-ui .chat-col mj-conversation-chat-area .composer-actions {
  padding: 0 var(--mj-space-2) var(--mj-space-1-5);
  gap: var(--mj-space-1);
}
.mjc-ui .chat-col mj-conversation-chat-area .send-button-icon {
  width: 30px;
  height: 30px;
  border-radius: var(--mj-radius-md);
}

/* Align-style Outcomes & KPI Scorecard Dashboard inside Tasks → Outcomes */
.mjc-ui .mjc-align-dash {
  display: flex;
  flex-direction: column;
  gap: var(--mj-space-3-5);
  padding: var(--mj-space-4);
}
.mjc-ui .mjc-align-hero {
  display: grid;
  grid-template-columns: minmax(220px, 1.15fr) minmax(0, 1.85fr);
  gap: var(--mj-space-4);
  align-items: center;
}
@media (max-width: 860px) {
  .mjc-ui .mjc-align-hero {
    grid-template-columns: 1fr;
  }
}
.mjc-ui .mjc-align-score {
  display: flex;
  flex-direction: column;
  gap: var(--mj-space-1-5);
  padding-right: var(--mj-space-4);
  border-right: 1px solid var(--mj-border-subtle);
}
@media (max-width: 860px) {
  .mjc-ui .mjc-align-score {
    padding-right: 0;
    padding-bottom: var(--mj-space-3);
    border-right: 0;
    border-bottom: 1px solid var(--mj-border-subtle);
  }
}
.mjc-ui .mjc-align-score-top {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: var(--mj-space-2);
}
.mjc-ui .mjc-align-score-num {
  font-size: var(--mj-text-2xl);
  font-weight: 700;
  font-variant-numeric: tabular-nums;
  line-height: 1.1;
  color: var(--mj-text-primary);
}
.mjc-ui .mjc-align-tiles {
  display: grid;
  grid-template-columns: repeat(5, minmax(0, 1fr));
  gap: var(--mj-space-2);
}
@media (max-width: 720px) {
  .mjc-ui .mjc-align-tiles {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
}
.mjc-ui .mjc-align-tile {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: var(--mj-space-0-5);
  padding: var(--mj-space-2-5) var(--mj-space-3);
  border: 1px solid var(--mj-border-default);
  border-radius: var(--mj-radius-md);
  background: var(--mj-bg-surface);
  text-align: left;
  transition: border-color var(--mj-transition-fast), background var(--mj-transition-fast);
}
.mjc-ui .mjc-align-tile:hover {
  background: var(--mj-bg-surface-hover);
  border-color: var(--mj-border-strong);
}
.mjc-ui .mjc-align-tile.is-on {
  background: var(--mjc-bg-selected);
  border-color: var(--mj-brand-primary);
}
.mjc-ui .mjc-align-tile-n {
  font-size: var(--mj-text-lg);
  font-weight: 700;
  font-variant-numeric: tabular-nums;
  line-height: 1.15;
  color: var(--mj-text-primary);
}
.mjc-ui .mjc-align-tile.is-brand .mjc-align-tile-n { color: var(--mj-brand-primary); }
.mjc-ui .mjc-align-tile.is-warn .mjc-align-tile-n { color: var(--mj-status-warning-text); }
.mjc-ui .mjc-align-tile.is-ok .mjc-align-tile-n { color: var(--mj-status-success-text); }
.mjc-ui .mjc-align-tile-lbl {
  font-size: var(--mj-text-xs);
  font-weight: 600;
  color: var(--mj-text-muted);
}
.mjc-ui .mjc-align-sec-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: var(--mj-space-2);
  flex-wrap: wrap;
}
.mjc-ui .mjc-align-sec-title {
  font-size: var(--mj-text-sm);
  font-weight: 700;
  text-transform: uppercase;
  letter-spacing: 0.04em;
  color: var(--mj-text-muted);
  display: inline-flex;
  align-items: center;
  gap: var(--mj-space-1-5);
}
.mjc-ui .mjc-align-kpi-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(240px, 1fr));
  gap: var(--mj-space-3);
}
.mjc-ui .mjc-align-kpi-card {
  display: flex;
  flex-direction: column;
  gap: var(--mj-space-2);
  padding: var(--mj-space-3-5);
  border: 1px solid var(--mj-border-default);
  border-radius: var(--mj-radius-lg);
  background: var(--mj-bg-surface);
  transition: border-color var(--mj-transition-fast);
}
.mjc-ui .mjc-align-kpi-card.is-editable:hover {
  border-color: var(--mj-brand-primary);
}
.mjc-ui .mjc-align-kpi-btn {
  display: flex;
  flex-direction: column;
  gap: var(--mj-space-2);
  width: 100%;
  text-align: left;
}
.mjc-ui .mjc-align-kpi-top {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: var(--mj-space-2);
}
.mjc-ui .mjc-align-kpi-val {
  display: flex;
  align-items: baseline;
  gap: var(--mj-space-1-5);
  font-variant-numeric: tabular-nums;
}
.mjc-ui .mjc-align-kpi-cur {
  font-size: var(--mj-text-xl);
  font-weight: 700;
  color: var(--mj-text-primary);
  line-height: 1.15;
}
.mjc-ui .mjc-align-kpi-tgt {
  font-size: var(--mj-text-sm);
  color: var(--mj-text-muted);
}
.mjc-ui .mjc-align-kpi-pct {
  margin-left: auto;
  font-size: var(--mj-text-xs);
  font-weight: 700;
  font-variant-numeric: tabular-nums;
}
.mjc-ui .mjc-align-kpi-pct.ok { color: var(--mj-status-success-text); }
.mjc-ui .mjc-align-kpi-pct.warn { color: var(--mj-status-warning-text); }
.mjc-ui .mjc-align-kpi-pct.err { color: var(--mj-status-error-text); }
.mjc-ui .mjc-align-kpi-meta {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: var(--mj-space-2);
  font-size: var(--mj-text-xs);
  color: var(--mj-text-muted);
}
.mjc-ui .mjc-align-kpi-edit {
  display: flex;
  align-items: center;
  gap: var(--mj-space-1-5);
}
.mjc-ui .mjc-align-kpi-edit .input {
  width: 96px;
  height: 28px;
  padding: 0 var(--mj-space-2);
}
.mjc-ui .mjc-align-dash-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: var(--mj-space-3);
  flex-wrap: wrap;
  padding-bottom: var(--mj-space-3);
  margin-bottom: var(--mj-space-3);
  border-bottom: 1px solid var(--mj-border-subtle);
}
.mjc-ui .mjc-align-empty {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: var(--mj-space-3);
  flex-wrap: wrap;
  padding: var(--mj-space-4);
  border: 1px dashed var(--mj-border-strong);
  border-radius: var(--mj-radius-lg);
  background: var(--mj-bg-surface-sunken);
}
.mjc-ui .mjc-tl-filter-bar {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: var(--mj-space-2) var(--mj-space-3);
  padding: var(--mj-space-2-5) 0 var(--mj-space-3);
  margin-bottom: var(--mj-space-3);
  border-bottom: 1px solid var(--mj-border-subtle);
}
.mjc-ui .mjc-tl-presets {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: var(--mj-space-1-5);
}
.mjc-ui .mjc-tl-preset {
  display: inline-flex;
  align-items: center;
  gap: var(--mj-space-1);
  padding: var(--mj-space-1) var(--mj-space-2-5);
  border: 1px solid var(--mj-border-default);
  border-radius: var(--mj-radius-full);
  background: var(--mj-bg-surface);
  color: var(--mj-text-secondary);
  font-size: var(--mj-text-xs);
  font-weight: 600;
  transition: border-color var(--mj-transition-fast), background var(--mj-transition-fast), color var(--mj-transition-fast);
}
.mjc-ui .mjc-tl-preset:hover {
  background: var(--mj-bg-surface-hover);
  border-color: var(--mj-border-strong);
}
.mjc-ui .mjc-tl-preset.is-on {
  background: var(--mjc-bg-selected);
  border-color: var(--mj-brand-primary);
  color: var(--mj-brand-primary);
}
.mjc-ui .mjc-tl-dates {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: var(--mj-space-2);
}
.mjc-ui .mjc-tl-date-field {
  display: inline-flex;
  align-items: center;
  gap: var(--mj-space-1-5);
  font-size: var(--mj-text-xs);
  font-weight: 600;
  color: var(--mj-text-muted);
}
.mjc-ui .mjc-tl-date-field .input {
  width: auto;
  min-width: 132px;
  height: 30px;
  padding: 0 var(--mj-space-2);
  font-size: var(--mj-text-xs);
}
.mjc-ui .mjc-dir-picked {
  display: flex;
  align-items: center;
  gap: var(--mj-space-2);
  padding: var(--mj-space-2) var(--mj-space-2-5);
  border: 1px solid var(--mj-brand-primary);
  border-radius: var(--mj-radius-md);
  background: var(--mjc-bg-selected);
}
.mjc-ui .mjc-dir-list {
  list-style: none;
  margin: 0;
  padding: var(--mj-space-1);
  border: 1px solid var(--mj-border-default);
  border-radius: var(--mj-radius-md);
  background: var(--mj-bg-surface);
  max-height: 220px;
  overflow-y: auto;
  display: flex;
  flex-direction: column;
  gap: var(--mj-space-0-5);
}
.mjc-ui .mjc-dir-opt {
  display: flex;
  align-items: center;
  gap: var(--mj-space-2);
  width: 100%;
  padding: var(--mj-space-1-5) var(--mj-space-2);
  border-radius: var(--mj-radius-sm);
  text-align: left;
  transition: background var(--mj-transition-fast);
}
.mjc-ui .mjc-dir-opt:hover {
  background: var(--mj-bg-surface-hover);
}
`;
