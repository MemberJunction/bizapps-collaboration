/**
 * Collaboration tokens. The palette is the consolidated UX design's: Shared is teal (anyone in the space can see it),
 * Team is slate (staff only), Private is indigo (one person and the assistant). Each has a light and a dark value, picked by
 * the host theme's `color-scheme`.
 */
const COLLAB_TOKENS_BODY = `
    --mjc-bg-selected: light-dark(rgba(11, 92, 171, 0.09), rgba(96, 165, 250, 0.15)); /* hex-ok: collaboration palette, light and dark */
    --mjc-border-control: light-dark(#94a3b8, #475569); /* hex-ok: collaboration palette, light and dark */
    --mjc-brand-subtle: light-dark(rgba(11, 92, 171, 0.10), rgba(96, 165, 250, 0.14)); /* hex-ok: collaboration palette, light and dark */
    --mjc-brand-border: light-dark(rgba(11, 92, 171, 0.34), rgba(96, 165, 250, 0.38)); /* hex-ok: collaboration palette, light and dark */
    --mjc-shared: light-dark(#0d6b63, #5eead4); /* hex-ok: collaboration palette, light and dark */
    --mjc-shared-strong: light-dark(#0d6b63, #2dd4bf); /* hex-ok: collaboration palette, light and dark */
    --mjc-shared-strong-hover: light-dark(#09544e, #5eead4); /* hex-ok: collaboration palette, light and dark */
    --mjc-on-shared-strong: light-dark(#ffffff, #042f2e); /* hex-ok: collaboration palette, light and dark */
    --mjc-shared-bg: light-dark(#effcf9, rgba(45, 212, 191, 0.12)); /* hex-ok: collaboration palette, light and dark */
    --mjc-shared-border: light-dark(rgba(13, 107, 99, 0.34), rgba(45, 212, 191, 0.34)); /* hex-ok: collaboration palette, light and dark */
    --mjc-team: light-dark(#334155, #cbd5e1); /* hex-ok: collaboration palette, light and dark */
    --mjc-team-bg: light-dark(#f1f5f9, rgba(148, 163, 184, 0.14)); /* hex-ok: collaboration palette, light and dark */
    --mjc-team-border: light-dark(#cbd5e1, #334155); /* hex-ok: collaboration palette, light and dark */
    --mjc-private: light-dark(#4338ca, #a5b4fc); /* hex-ok: collaboration palette, light and dark */
    --mjc-private-bg: light-dark(#eef2ff, rgba(129, 140, 248, 0.14)); /* hex-ok: collaboration palette, light and dark */
    --mjc-private-border: light-dark(rgba(67, 56, 202, 0.30), rgba(165, 180, 252, 0.34)); /* hex-ok: collaboration palette, light and dark */
    --mjc-fi-pdf-fg: light-dark(#b91c1c, #fca5a5); /* hex-ok: collaboration palette, light and dark */
    --mjc-fi-pdf-bg: light-dark(#fef2f2, rgba(239, 68, 68, 0.16)); /* hex-ok: collaboration palette, light and dark */
    --mjc-fi-doc-fg: light-dark(#1d4ed8, #93c5fd); /* hex-ok: collaboration palette, light and dark */
    --mjc-fi-doc-bg: light-dark(#eff6ff, rgba(59, 130, 246, 0.16)); /* hex-ok: collaboration palette, light and dark */
    --mjc-fi-xls-fg: light-dark(#15803d, #86efac); /* hex-ok: collaboration palette, light and dark */
    --mjc-fi-xls-bg: light-dark(#f0fdf4, rgba(34, 197, 94, 0.16)); /* hex-ok: collaboration palette, light and dark */
    --mjc-fi-ppt-fg: light-dark(#c2410c, #fdba74); /* hex-ok: collaboration palette, light and dark */
    --mjc-fi-ppt-bg: light-dark(#fff7ed, rgba(249, 115, 22, 0.16)); /* hex-ok: collaboration palette, light and dark */
    --mjc-fi-img-fg: light-dark(#6d28d9, #c4b5fd); /* hex-ok: collaboration palette, light and dark */
    --mjc-fi-img-bg: light-dark(#f5f3ff, rgba(139, 92, 246, 0.16)); /* hex-ok: collaboration palette, light and dark */
    --mjc-shadow-xs: light-dark(0 1px 2px rgba(15, 23, 42, 0.04), 0 1px 2px rgba(0, 0, 0, 0.32)); /* hex-ok: collaboration palette, light and dark */
    --mjc-team-strong: var(--mjc-team);
    --mjc-on-strong: var(--mj-brand-on-primary);
    --mjc-ai-from: var(--mj-brand-primary);
    --mjc-ai-to: var(--mjc-private);
    --mjc-mention-agent-bg: linear-gradient(135deg, #667eea 0%, #764ba2 100%); /* hex-ok: matches MJ composer agent mention chip gradient */
    --mjc-mention-agent-border: rgba(102, 126, 234, 0.4); /* hex-ok: matches MJ composer agent mention chip border */
    --mjc-mention-user-bg: linear-gradient(135deg, #f093fb 0%, #f5576c 100%); /* hex-ok: matches MJ composer user mention chip gradient */
    --mjc-mention-user-border: rgba(240, 147, 251, 0.4); /* hex-ok: matches MJ composer user mention chip border */
    --mjc-warn-bg: var(--mj-status-warning-bg);
    --mjc-warn-text: var(--mj-status-warning-text);
    --mjc-private-strong: var(--mjc-private);
    --mjc-private-ink: var(--mjc-private);
    --mjc-on-private: var(--mj-brand-on-accent);
    --mjc-ok: var(--mj-status-success);
    --mjc-ok-bg: var(--mj-status-success-bg);
    --mjc-ok-border: var(--mj-status-success-border);
    --mjc-danger: var(--mj-status-error);
    --mjc-danger-bg: var(--mj-status-error-bg);
    --mjc-danger-border: var(--mj-status-error-border);
    --mjc-surface-quote: var(--mj-bg-surface-sunken);
    --mjc-font-feature-settings: 'cv11', 'ss01';
    --mjc-line-height: 1.45;
`;

/** The tokens on a widget's own host, so a widget used on its own (a gallery, a test, another app) still resolves them. */
export const COLLAB_TOKENS_CSS = `
    :host {${COLLAB_TOKENS_BODY}}
`;

/** The same tokens on the surface root, for everything inside `.mjc-ui`, dialogs and popovers included. */
export const COLLAB_UI_TOKENS_CSS = `
    .mjc-ui {${COLLAB_TOKENS_BODY}}
`;
