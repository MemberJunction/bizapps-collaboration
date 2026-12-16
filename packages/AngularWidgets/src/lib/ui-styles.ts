/**
 * The Collaboration design, as one stylesheet. It is the CSS of the consolidated UX prototype, unchanged apart from
 * what a host page needs: every rule sits under `.mjc-ui` (the surface's root, which is also the `app` size container
 * the `@container app` rules measure), the prototype's page-level and demo-only rules are gone, and element resets
 * carry no specificity of their own so MJ's components keep their look inside the surface.
 *
 * Standard `--mj-*` tokens resolve from the host theme. The `--mjc-*` tokens are in `tokens.ts`.
 * Widgets render the prototype's markup with these class names and add no colours or spacing of their own.
 */
export const COLLAB_UI_CSS = `
.mjc-ui {
    container: app / inline-size;
    display: flex; flex-direction: column;
    width: 100%; height: 100%; min-height: 0; position: relative;
    font-size: var(--mj-text-base); line-height: 1.45;
    color: var(--mj-text-primary); background: var(--mj-bg-page);
    -webkit-font-smoothing: antialiased;
    accent-color: var(--mj-brand-primary);

    @media (prefers-reduced-motion: reduce) {
      *, *::before, *::after { animation-duration: 0.01ms !important; transition-duration: 0.01ms !important; scroll-behavior: auto !important; }
    }

    *, *::before, *::after { box-sizing: border-box; }
    :where(button:not(.mj-btn), input, textarea, select) { font: inherit; color: inherit; }
    :where(button:not(.mj-btn)) { border: 0; background: none; padding: 0; cursor: pointer; }
    button:focus-visible, a:focus-visible, summary:focus-visible, input:focus-visible, textarea:focus-visible, select:focus-visible {
      outline: none;
      box-shadow: var(--mj-focus-ring);
    }
    :where(h1, h2, h3, p) { margin: 0; }
    :where(ul) { list-style: none; margin: 0; padding: 0; }
    :where(svg) { display: inline-block; vertical-align: middle; flex-shrink: 0; }
    [hidden] { display: none !important; }
    .sr { position: absolute; width: 1px; height: 1px; overflow: hidden; clip-path: inset(50%); white-space: nowrap; }

    /* =====================================================================
       Shell Header (52px): Authentic MJE Shell (Staff) vs Branded Portal (Client)
       ===================================================================== */
    .shell-top {
      flex: none; height: 52px; display: flex; align-items: center; justify-content: space-between;
      gap: var(--mj-space-3); padding: 0 var(--mj-space-4);
      background: var(--mj-bg-surface); border-bottom: 1px solid var(--mj-border-default);
    }
    .shell-l, .shell-r { display: flex; align-items: center; gap: var(--mj-space-2); min-width: 0; }

    .mje-app-switch {
      display: inline-flex; align-items: center; gap: var(--mj-space-2); height: 32px; padding: 0 var(--mj-space-2-5);
      border-radius: var(--mj-radius-md); font-weight: 650; font-size: var(--mj-text-sm); color: var(--mj-text-primary);
    }
    .mje-app-switch:hover { background: var(--mj-bg-surface-hover); }
    .mje-sep { width: 1px; height: 18px; background: var(--mj-border-default); flex: none; }
    .mje-nav-pill {
      display: inline-flex; align-items: center; gap: var(--mj-space-1-5); height: 32px; padding: 0 var(--mj-space-3);
      border-radius: var(--mj-radius-md); font-size: var(--mj-text-sm); font-weight: 600; color: var(--mj-text-secondary);
    }
    .mje-nav-pill:hover { background: var(--mj-bg-surface-hover); color: var(--mj-text-primary); }
    .mje-nav-pill.active { background: var(--mjc-brand-subtle); color: var(--mj-brand-primary); }
    .mje-pill-cnt {
      display: inline-grid; place-items: center; min-width: 18px; height: 18px; padding: 0 var(--mj-space-1-5);
      border-radius: var(--mj-radius-full); font-size: var(--mj-text-xs); font-weight: 700;
      background: var(--mj-brand-primary); color: var(--mj-brand-on-primary);
    }

    .shell-search {
      display: inline-flex; align-items: center; justify-content: space-between; gap: var(--mj-space-2);
      width: 230px; height: 34px; padding: 0 var(--mj-space-2-5);
      border: 1px solid var(--mj-border-default); border-radius: var(--mj-radius-md);
      background: var(--mj-bg-page); color: var(--mj-text-muted); font-size: var(--mj-text-sm);
    }
    .shell-search:hover { border-color: var(--mj-border-strong); color: var(--mj-text-secondary); }
    .kbd {
      font-size: var(--mj-text-xs); font-weight: 600; padding: 1px var(--mj-space-1-5); border-radius: var(--mj-radius-sm);
      border: 1px solid var(--mj-border-default); background: var(--mj-bg-surface); color: var(--mj-text-muted);
    }

    .icon-btn {
      position: relative; width: 32px; height: 32px; border-radius: var(--mj-radius-md);
      display: inline-grid; place-items: center; color: var(--mj-text-secondary);
      transition: background var(--mj-transition-fast), color var(--mj-transition-fast);
    }
    .icon-btn:hover { background: var(--mj-bg-surface-hover); color: var(--mj-text-primary); }
    .notif-dot {
      position: absolute; top: 6px; right: 6px; width: 7px; height: 7px; border-radius: var(--mj-radius-full);
      background: var(--mj-status-error); box-shadow: 0 0 0 2px var(--mj-bg-surface);
    }

    /* =====================================================================
       Collaboration Space Strip (Space Switcher + Utilities + Underline Tabs)
       ===================================================================== */
    .space-strip {
      flex: none; background: var(--mj-bg-surface);
      border-bottom: 1px solid var(--mj-border-default); padding: var(--mj-space-2-5) var(--mj-space-6) 0;
    }
    .space-strip-top {
      display: flex; align-items: center; justify-content: space-between;
      gap: var(--mj-space-2-5) var(--mj-space-3-5); flex-wrap: wrap; margin-bottom: var(--mj-space-2);
    }
    .crumb {
      display: flex; align-items: center; gap: var(--mj-space-1-5); font-size: var(--mj-text-xs);
      color: var(--mj-text-muted); margin-bottom: var(--mj-space-1);
    }
    .crumb button { color: var(--mj-text-muted); border-radius: var(--mj-radius-sm); padding: 1px var(--mj-space-1); }
    .crumb button:hover { color: var(--mj-text-link); text-decoration: underline; }
    .space-title-row { display: flex; align-items: center; gap: var(--mj-space-2); flex-wrap: wrap; }

    /* The Space Switcher lives right inside Collaboration's own header strip */
    .space-switcher-btn {
      display: inline-flex; align-items: center; gap: var(--mj-space-2);
      padding: var(--mj-space-1) var(--mj-space-2-5) var(--mj-space-1) var(--mj-space-1-5); margin-left: -6px;
      border-radius: var(--mj-radius-md); border: 1px solid transparent;
      font-size: var(--mj-text-lg); font-weight: 700; letter-spacing: -0.015em; color: var(--mj-text-primary);
      transition: background var(--mj-transition-fast), border-color var(--mj-transition-fast);
    }
    .space-switcher-btn:hover { background: var(--mj-bg-surface-hover); border-color: var(--mj-border-default); }
    .space-switcher-btn .chev { color: var(--mj-text-muted); }

    .strip-actions { display: flex; align-items: center; gap: var(--mj-space-2); flex-wrap: wrap; }

    .ask-pill {
      display: inline-flex; align-items: center; gap: var(--mj-space-1-5); height: 32px; padding: 0 var(--mj-space-2-5);
      border-radius: var(--mj-radius-md); border: 1px solid var(--mjc-private-border);
      background: var(--mjc-private-bg); color: var(--mjc-private);
      font-size: var(--mj-text-sm); font-weight: 600; transition: filter var(--mj-transition-fast);
    }
    .ask-pill:hover:not(:disabled) { filter: brightness(0.96); }
    .ask-pill[aria-expanded="true"] { border-color: var(--mjc-private); box-shadow: inset 0 0 0 1px var(--mjc-private); }
    .ask-pill:disabled { opacity: 0.55; cursor: not-allowed; }
    .only-you {
      font-size: var(--mj-text-xs); font-weight: 700; padding: 1px var(--mj-space-1-5); border-radius: var(--mj-radius-full);
      background: var(--mj-bg-surface); border: 1px solid var(--mjc-private-border); color: var(--mjc-private);
    }

    .people-pill {
      display: inline-flex; align-items: center; gap: var(--mj-space-2); height: 32px; padding: 0 var(--mj-space-2-5) 0 var(--mj-space-1-5);
      border-radius: var(--mj-radius-full); border: 1px solid var(--mj-border-default);
      background: var(--mj-bg-page); font-size: var(--mj-text-xs); font-weight: 600; color: var(--mj-text-primary);
    }
    .people-pill:hover { border-color: var(--mj-border-strong); background: var(--mj-bg-surface-hover); }
    .people-pill.team-scope { background: var(--mjc-team-bg); border-color: var(--mjc-team-border); color: var(--mjc-team); }

    .tabs { display: flex; align-items: center; gap: var(--mj-space-0-5); overflow-x: auto; scrollbar-width: thin; }
    .tab {
      flex: none; display: inline-flex; align-items: center; gap: var(--mj-space-1-5);
      padding: var(--mj-space-2) var(--mj-space-3) var(--mj-space-2-5); font-size: var(--mj-text-sm); font-weight: 550; color: var(--mj-text-muted);
      border-bottom: 2.5px solid transparent; white-space: nowrap;
      transition: color var(--mj-transition-fast), background var(--mj-transition-fast);
    }
    .tab:hover { color: var(--mj-text-primary); background: var(--mj-bg-surface-hover); border-radius: var(--mj-radius-md) var(--mj-radius-md) 0 0; }
    .tab[aria-current="page"] { color: var(--mj-brand-primary); font-weight: 650; border-bottom-color: var(--mj-brand-primary); }
    .tab-cnt {
      font-size: var(--mj-text-xs); font-weight: 600; padding: 1px var(--mj-space-1-5); border-radius: var(--mj-radius-full);
      background: var(--mj-bg-surface-sunken); color: var(--mj-text-muted);
    }
    .tab[aria-current="page"] .tab-cnt { background: var(--mjc-brand-subtle); color: var(--mj-brand-primary); }

    .banner {
      flex: none; display: flex; align-items: center; justify-content: space-between;
      flex-wrap: wrap; gap: var(--mj-space-2) var(--mj-space-3); padding: var(--mj-space-2) var(--mj-space-6); font-size: var(--mj-text-sm);
      border-bottom: 1px solid var(--mj-border-default);
      background: var(--mj-status-warning-bg); color: var(--mj-text-primary);
    }
    .banner.preview { background: var(--mjc-private-bg); border-bottom-color: var(--mjc-private-border); }

    /* =====================================================================
       Workspace Grid: Contextual Rail (Home/Files/Chat/Meetings only) + Main + Assistant Push Panel
       ===================================================================== */
    .workspace { flex: 1; min-height: 0; display: flex; overflow: hidden; position: relative; }

    .ctx-rail {
      width: 268px; flex: none; background: var(--mj-bg-surface);
      border-right: 1px solid var(--mj-border-default);
      display: flex; flex-direction: column; overflow-y: auto; overflow-x: hidden; padding: var(--mj-space-3) var(--mj-space-2-5); gap: var(--mj-space-2-5);
    }
    .ctx-rail.narrow { width: 236px; }
    .ctx-rail.chat-rail { width: 296px; padding: 0; gap: 0; }
    .rail-head {
      display: flex; align-items: center; justify-content: space-between;
      padding: var(--mj-space-1) var(--mj-space-2) var(--mj-space-0-5); font-size: var(--mj-text-xs); font-weight: 700;
      letter-spacing: 0.04em; text-transform: uppercase; color: var(--mj-text-muted);
    }
    .rail-item {
      width: 100%; text-align: left; padding: var(--mj-space-2) var(--mj-space-2-5); border-radius: var(--mj-radius-md);
      display: flex; align-items: center; justify-content: space-between; gap: var(--mj-space-2);
      font-size: var(--mj-text-sm); font-weight: 500; color: var(--mj-text-secondary);
      transition: background var(--mj-transition-fast), color var(--mj-transition-fast);
    }
    .rail-item:hover { background: var(--mj-bg-surface-hover); color: var(--mj-text-primary); }
    .rail-item[aria-current="page"], .rail-item[aria-current="true"] {
      background: var(--mjc-bg-selected); color: var(--mj-brand-primary); font-weight: 600;
    }
    .rail-l { display: flex; align-items: center; gap: var(--mj-space-2); min-width: 0; flex: 1; }
    .rail-lbl { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
    .tree-row { display: flex; align-items: center; min-width: 0; }
    .tree-row > .rail-item { flex: 1; min-width: 0; width: auto; }
    .tree-tw { width: 20px; height: 28px; display: grid; place-items: center; color: var(--mj-text-muted); border-radius: var(--mj-radius-sm); flex: none; }
    .tree-tw:hover { background: var(--mj-bg-surface-hover); color: var(--mj-text-primary); }

    .main-pane { flex: 1; min-width: 0; min-height: 0; overflow-y: auto; padding: var(--mj-space-5) var(--mj-space-6) var(--mj-space-9); }
    .main-pane.flush { padding: 0; overflow: hidden; display: flex; flex-direction: column; background: var(--mj-bg-surface); }
    /* Card and form pages stay centered at a comfortable width. Tables and lists (.wide) use the full width, since more room means more columns in view. */
    .container { max-width: 1400px; margin: 0 auto; display: flex; flex-direction: column; gap: var(--mj-space-5); }
    .container.wide { max-width: none; margin: 0; }

    /* =====================================================================
       Calmed Space-Type Tiles & Calmed Avatar Tints (No Skittles!)
       ===================================================================== */
    .tile {
      display: inline-grid; place-items: center; flex: none;
      width: 24px; height: 24px; border-radius: var(--mj-radius-md);
      color: var(--tile-hue);
      background: color-mix(in srgb, var(--tile-hue) 13%, var(--mj-bg-surface));
      border: 1px solid color-mix(in srgb, var(--tile-hue) 22%, transparent);
    }
    .tile.sm { width: 20px; height: 20px; border-radius: var(--mj-radius-sm); }
    .tile.md { width: 28px; height: 28px; border-radius: var(--mj-radius-md); }
    .tile.lg { width: 36px; height: 36px; border-radius: var(--mj-radius-md); }
    .tile.rel { --tile-hue: light-dark(#475569, #cbd5e1); } /* hex-ok: categorical palette */
    .tile.eng { --tile-hue: light-dark(#1d5fd1, #8ab4ff); } /* hex-ok: categorical palette */
    .tile.wks { --tile-hue: light-dark(#6650c8, #b3a6f5); } /* hex-ok: categorical palette */
    .tile.com { --tile-hue: light-dark(#a5552b, #e8a27c); } /* hex-ok: categorical palette */
    .tile.coh { --tile-hue: light-dark(#0c7c72, #5fcfc1); } /* hex-ok: categorical palette */

    /* Calmed avatars: soft tinted circles with crisp AA-compliant initials */
    .av {
      display: inline-grid; place-items: center; flex: none;
      width: 28px; height: 28px; border-radius: var(--mj-radius-full);
      font-size: var(--mj-text-xs); font-weight: 700; letter-spacing: 0.01em; user-select: none;
      color: var(--av-fg);
      background: color-mix(in srgb, var(--av-fg) 13%, var(--mj-bg-surface));
      border: 1px solid color-mix(in srgb, var(--av-fg) 22%, transparent);
    }
    .av.xs { width: 21px; height: 21px; font-size: 9px; }
    .av.sm { width: 24px; height: 24px; font-size: 9.5px; }
    .av.md { width: 32px; height: 32px; font-size: var(--mj-text-xs); }
    .av.c1 { --av-fg: light-dark(#3b4cb8, #a5b4fc); } /* muted indigo */ /* hex-ok: categorical palette */
    .av.c2 { --av-fg: light-dark(#1e5c8a, #93c5fd); } /* muted steel blue */ /* hex-ok: categorical palette */
    .av.c3 { --av-fg: light-dark(#8c4a2b, #f3b591); } /* muted clay */ /* hex-ok: categorical palette */
    .av.c4 { --av-fg: light-dark(#2c5d57, #7ad3c8); } /* muted sage-teal */ /* hex-ok: categorical palette */
    .av.c5 { --av-fg: light-dark(#7c3f58, #e8a7c0); } /* muted plum */ /* hex-ok: categorical palette */
    .av.c6 { --av-fg: light-dark(#5b4b8a, #c4b5fd); } /* muted violet */ /* hex-ok: categorical palette */
    .av.c7 { --av-fg: light-dark(#475569, #cbd5e1); } /* slate */ /* hex-ok: categorical palette */
    .av.c8 { --av-fg: light-dark(#2f6642, #8fd1a6); } /* muted moss */ /* hex-ok: categorical palette */
    /* Subtle teal outer ring for outside participants (staff view only) */
    .av.ext { box-shadow: 0 0 0 1.5px var(--mj-bg-surface), 0 0 0 3px var(--mjc-shared-strong); }

    .av-stack { display: inline-flex; align-items: center; }
    .av-stack .av { box-shadow: 0 0 0 2px var(--mj-bg-surface); }
    .av-stack .av.ext { box-shadow: 0 0 0 1.5px var(--mj-bg-surface), 0 0 0 3px var(--mjc-shared-strong); }
    .av-stack .av + .av { margin-left: -6px; }
    .av-stack .av.ext + .av.ext { margin-left: -2px; }

    .ai-av {
      display: inline-grid; place-items: center; flex: none;
      width: 28px; height: 28px; border-radius: var(--mj-radius-md);
      color: var(--mjc-private);
      background: var(--mjc-private-bg);
      border: 1px solid var(--mjc-private-border);
    }
    .ai-av.sm { width: 22px; height: 22px; border-radius: var(--mj-radius-md); }
    .ai-av.md { width: 32px; height: 32px; border-radius: var(--mj-radius-md); }

    /* =====================================================================
       Shared Primitives: Buttons, Chips, Cards, Tables, Inputs, File Badges
       ===================================================================== */
    .btn {
      display: inline-flex; align-items: center; justify-content: center; gap: var(--mj-space-1-5);
      min-height: 34px; padding: var(--mj-space-1-5) var(--mj-space-3); border-radius: var(--mj-radius-md);
      border: 1px solid var(--mj-border-strong); background: var(--mj-bg-surface);
      color: var(--mj-text-primary); font-size: var(--mj-text-sm); font-weight: 600; white-space: nowrap;
      transition: background var(--mj-transition-fast), border-color var(--mj-transition-fast);
    }
    .btn:hover:not(:disabled) { background: var(--mj-bg-surface-hover); }
    .btn:disabled { opacity: 0.55; cursor: not-allowed; }
    .btn.primary { background: var(--mj-brand-primary); border-color: var(--mj-brand-primary); color: var(--mj-brand-on-primary); }
    .btn.primary:hover:not(:disabled) { background: var(--mj-brand-primary-hover); border-color: var(--mj-brand-primary-hover); }
    .btn.shared-cta { background: var(--mjc-shared-strong); border-color: var(--mjc-shared-strong); color: var(--mjc-on-shared-strong); }
    .btn.shared-cta:hover:not(:disabled) { background: var(--mjc-shared-strong-hover); border-color: var(--mjc-shared-strong-hover); }
    .btn.danger { background: var(--mj-status-error); border-color: var(--mj-status-error); color: var(--mj-status-on-error); }
    .btn.danger-outline { color: var(--mj-status-error-text); border-color: var(--mj-status-error-border); }
    .btn.danger-outline:hover { background: var(--mj-status-error-bg); }
    .btn.ghost { border-color: transparent; background: transparent; color: var(--mj-text-secondary); padding: var(--mj-space-1-5) var(--mj-space-2-5); }
    .btn.ghost:hover { background: var(--mj-bg-surface-hover); color: var(--mj-text-primary); }
    .btn.sm { min-height: 30px; padding: var(--mj-space-1) var(--mj-space-2-5); font-size: var(--mj-text-xs); border-radius: var(--mj-radius-md); }

    .input, .textarea, .select {
      background: var(--mj-bg-surface); border: 1px solid var(--mjc-border-control);
      border-radius: var(--mj-radius-md); padding: var(--mj-space-1-5) var(--mj-space-2-5); font-size: var(--mj-text-base);
      color: var(--mj-text-primary); outline: none;
    }
    .input, .select { height: 36px; }
    .textarea { min-height: 72px; resize: vertical; }
    .input:focus, .textarea:focus, .select:focus { border-color: var(--mj-brand-primary); box-shadow: 0 0 0 3px var(--mjc-brand-subtle); }

    .seg {
      display: inline-flex; padding: var(--mj-space-0-5); gap: var(--mj-space-0-5);
      border-radius: var(--mj-radius-md); border: 1px solid var(--mj-border-default);
      background: var(--mj-bg-surface-sunken);
    }
    .seg-btn {
      min-height: 26px; padding: var(--mj-space-0-5) var(--mj-space-2-5); border-radius: var(--mj-radius-md);
      font-size: var(--mj-text-xs); font-weight: 600; color: var(--mj-text-muted); white-space: nowrap;
    }
    .seg-btn:hover { color: var(--mj-text-primary); }
    .seg-btn[aria-pressed="true"] { background: var(--mj-bg-surface); color: var(--mj-text-primary); box-shadow: var(--mjc-shadow-xs); }

    .chip {
      display: inline-flex; align-items: center; gap: var(--mj-space-1); height: 22px; padding: 0 var(--mj-space-2);
      border-radius: var(--mj-radius-full); font-size: var(--mj-text-xs); font-weight: 600; white-space: nowrap;
      border: 1px solid var(--mj-border-default); background: var(--mj-bg-surface-sunken); color: var(--mj-text-secondary);
    }
    .chip.brand { background: var(--mjc-brand-subtle); border-color: var(--mjc-brand-border); color: var(--mj-brand-primary); }
    .chip.shared { background: var(--mjc-shared-bg); border-color: var(--mjc-shared-border); color: var(--mjc-shared); }
    .chip.team { background: var(--mjc-team-bg); border-color: var(--mjc-team-border); color: var(--mjc-team); }
    .chip.private { background: var(--mjc-private-bg); border-color: var(--mjc-private-border); color: var(--mjc-private); }
    .chip.ok { background: var(--mj-status-success-bg); border-color: var(--mj-status-success-border); color: var(--mj-status-success-text); }
    .chip.warn { background: var(--mj-status-warning-bg); border-color: var(--mj-status-warning-border); color: var(--mj-status-warning-text); }
    .chip.err { background: var(--mj-status-error-bg); border-color: var(--mj-status-error-border); color: var(--mj-status-error-text); }

    .status-dot { width: 6px; height: 6px; border-radius: var(--mj-radius-full); background: currentColor; }

    .ftype {
      display: inline-grid; place-items: center; flex: none;
      width: 30px; height: 30px; border-radius: var(--mj-radius-md);
      font-size: 9.5px; font-weight: 800; letter-spacing: 0.02em;
    }
    .ftype.sm { width: 24px; height: 24px; font-size: 8.5px; border-radius: var(--mj-radius-md); }
    .ft-pdf { background: var(--mjc-fi-pdf-bg); color: var(--mjc-fi-pdf-fg); }
    .ft-doc { background: var(--mjc-fi-doc-bg); color: var(--mjc-fi-doc-fg); }
    .ft-xls { background: var(--mjc-fi-xls-bg); color: var(--mjc-fi-xls-fg); }
    .ft-ppt { background: var(--mjc-fi-ppt-bg); color: var(--mjc-fi-ppt-fg); }
    .ft-img { background: var(--mjc-fi-img-bg); color: var(--mjc-fi-img-fg); }

    .card {
      background: var(--mj-bg-surface); border: 1px solid var(--mj-border-default);
      border-radius: var(--mj-radius-lg); box-shadow: var(--mjc-shadow-xs); overflow: hidden;
    }
    .card.pad { padding: var(--mj-space-4) var(--mj-space-5); }
    /* Cards asking for action now use a tinted full border (zero thick left borders!) */
    .card.action-card { border-color: color-mix(in srgb, var(--mj-brand-primary) 48%, var(--mj-border-default)); }
    .card.warn-card { border-color: var(--mj-status-warning-border); background: var(--mj-status-warning-bg); }
    .card.quiet { box-shadow: none; }
    button.card-btn {
      width: 100%; text-align: left; display: flex; flex-direction: column; gap: var(--mj-space-2);
      transition: border-color var(--mj-transition-fast), background var(--mj-transition-fast), box-shadow var(--mj-transition-fast);
    }
    button.card-btn:hover { border-color: var(--mj-border-strong); background: var(--mj-bg-surface-hover); }
    .meet-card { position: relative; display: flex; flex-direction: column; gap: var(--mj-space-1-5); padding: 0; }
    .meet-card-top { display: flex; align-items: center; justify-content: space-between; gap: var(--mj-space-2); padding: var(--mj-space-3-5) var(--mj-space-3-5) 0 var(--mj-space-4); }
    .meet-card-btn {
      width: 100%; text-align: left; padding: var(--mj-space-1-5) var(--mj-space-4) var(--mj-space-3-5); display: flex; flex-direction: column; gap: var(--mj-space-1-5);
      border-radius: 0 0 var(--mj-radius-lg) var(--mj-radius-lg);
    }
    .meet-card { transition: background var(--mj-transition-fast), border-color var(--mj-transition-fast); }
    .meet-card:has(.meet-card-btn:hover) { background: var(--mj-bg-surface-hover); border-color: var(--mj-border-strong); }
    .since-bar {
      display: flex; align-items: center; justify-content: space-between; flex-wrap: wrap; gap: var(--mj-space-2) var(--mj-space-3);
      padding: var(--mj-space-2-5) var(--mj-space-3-5); border-radius: var(--mj-radius-md);
      background: var(--mj-bg-surface-sunken); border: 1px solid var(--mj-border-default);
      font-size: var(--mj-text-sm); color: var(--mj-text-secondary);
    }
    .since-links { display: flex; align-items: center; flex-wrap: wrap; gap: var(--mj-space-1-5); }
    .since-pill {
      display: inline-flex; align-items: center; gap: var(--mj-space-1-5); padding: var(--mj-space-1) var(--mj-space-2-5); border-radius: var(--mj-radius-full);
      font-size: var(--mj-text-xs); font-weight: 500; color: var(--mj-text-primary);
      background: var(--mj-bg-surface); border: 1px solid var(--mj-border-default);
      transition: border-color var(--mj-transition-fast), background var(--mj-transition-fast);
    }
    .since-pill:hover { border-color: var(--mj-brand-primary); background: var(--mjc-bg-selected); color: var(--mj-brand-primary); }
    .phone-chat-filters {
      display: flex; align-items: center; gap: var(--mj-space-1-5); flex-wrap: wrap;
      padding: var(--mj-space-2) var(--mj-space-3); border-bottom: 1px solid var(--mj-border-subtle); background: var(--mj-bg-surface-card);
    }

    .card-head {
      padding: var(--mj-space-3) var(--mj-space-4); border-bottom: 1px solid var(--mj-border-subtle);
      display: flex; align-items: center; justify-content: space-between; gap: var(--mj-space-2-5); flex-wrap: wrap;
    }
    .card-title { font-size: var(--mj-text-base); font-weight: 700; display: inline-flex; align-items: center; gap: var(--mj-space-2); }
    .sec-head { display: flex; align-items: center; justify-content: space-between; gap: var(--mj-space-2-5); flex-wrap: wrap; margin-bottom: var(--mj-space-2); }
    .sec-title { font-size: var(--mj-text-base); font-weight: 700; display: inline-flex; align-items: center; gap: var(--mj-space-2); }
    .page-title { font-size: var(--mj-text-xl); font-weight: 700; letter-spacing: -0.015em; }

    .list > li { display: flex; align-items: stretch; border-top: 1px solid var(--mj-border-subtle); }
    .list > li:first-child { border-top: 0; }
    .row-main {
      flex: 1; min-width: 0; display: flex; align-items: center; gap: var(--mj-space-3);
      min-height: 48px; padding: var(--mj-space-2-5) var(--mj-space-4); text-align: left;
    }
    button.row-main:hover { background: var(--mj-bg-surface-hover); }
    .row-side { display: flex; align-items: center; gap: var(--mj-space-2); padding: 0 var(--mj-space-3-5) 0 0; }
    .row-title { font-weight: 600; overflow-wrap: anywhere; }

    .cols { display: grid; grid-template-columns: minmax(0, 1.65fr) minmax(300px, 1fr); gap: var(--mj-space-5); align-items: start; }
    .cols.even { grid-template-columns: repeat(2, minmax(0, 1fr)); }
    .cols > div { min-width: 0; display: flex; flex-direction: column; gap: var(--mj-space-5); }
    .grid-cards { display: grid; grid-template-columns: repeat(auto-fill, minmax(240px, 1fr)); gap: var(--mj-space-3); }
    .grid-board { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: var(--mj-space-3); align-items: start; }

    .stat-strip { display: grid; grid-template-columns: repeat(auto-fit, minmax(120px, 1fr)); gap: var(--mj-space-2-5); }
    .stat-tile {
      display: flex; flex-direction: column; gap: var(--mj-space-0-5); padding: var(--mj-space-2-5) var(--mj-space-3-5); text-align: left;
      background: var(--mj-bg-surface); border: 1px solid var(--mj-border-default);
      border-radius: var(--mj-radius-lg); box-shadow: var(--mjc-shadow-xs);
      transition: border-color var(--mj-transition-fast), background var(--mj-transition-fast);
    }
    .stat-tile:hover { background: var(--mj-bg-surface-hover); border-color: var(--mj-border-strong); }
    .stat-tile[aria-pressed="true"] { border-color: var(--mj-brand-primary); background: var(--mjc-bg-selected); }
    .stat-num { font-size: var(--mj-text-xl); font-weight: 700; line-height: 1.2; }
    .stat-lbl { font-size: var(--mj-text-xs); color: var(--mj-text-muted); }

    .toolbar { display: flex; align-items: center; justify-content: space-between; gap: var(--mj-space-2-5); flex-wrap: wrap; }
    .toolbar-l, .toolbar-r { display: flex; align-items: center; gap: var(--mj-space-2); flex-wrap: wrap; }

    table.mjc-table { width: 100%; border-collapse: collapse; font-size: var(--mj-text-base); }
    table.mjc-table thead th {
      text-align: left; font-size: var(--mj-text-xs); font-weight: 700; text-transform: uppercase; letter-spacing: 0.04em;
      color: var(--mj-text-muted); padding: var(--mj-space-2-5) var(--mj-space-3-5);
      border-bottom: 1px solid var(--mj-border-default); background: var(--mj-bg-surface-card);
    }
    table.mjc-table td, table.mjc-table tbody th { padding: var(--mj-space-2-5) var(--mj-space-3-5); border-bottom: 1px solid var(--mj-border-subtle); vertical-align: middle; font-weight: 400; text-align: left; }
    table.mjc-table tbody tr:last-child td, table.mjc-table tbody tr:last-child th { border-bottom: 0; }
    table.mjc-table tbody tr:hover td, table.mjc-table tbody tr:hover th { background: var(--mj-bg-surface-hover); }
    table.mjc-table td.t-sm { white-space: nowrap; }
    .f-open { display: flex; align-items: center; gap: var(--mj-space-2-5); width: 100%; text-align: left; }

    /* Tasks hierarchy */
    .task-li { flex-wrap: wrap; }
    .task-row { flex: 1 1 100%; min-width: 0; display: flex; align-items: center; gap: var(--mj-space-1-5); min-height: 48px; padding: var(--mj-space-1) var(--mj-space-3) var(--mj-space-1) var(--mj-space-2); }
    .task-row.sub { padding-left: var(--mj-space-9); }
    .tick { flex: none; display: grid; place-items: center; width: 34px; height: 34px; cursor: pointer; }
    .task-open { flex: 1; min-width: 0; display: flex; align-items: center; gap: var(--mj-space-2-5); padding: var(--mj-space-1-5) var(--mj-space-2); border-radius: var(--mj-radius-md); text-align: left; }
    .task-row:has(.task-open:hover) { background: var(--mj-bg-surface-hover); }
    .subs { flex: 1 0 100%; border-top: 1px solid var(--mj-border-subtle); background: var(--mj-bg-surface-sunken); }
    .done-text { text-decoration: line-through; color: var(--mj-text-muted); }

    /* =====================================================================
       Chat Surface (Full-Bleed Feed + Audience-Locked Composer + Files in Scope)
       ===================================================================== */
    .chat-wrap { flex: 1; min-height: 0; display: flex; overflow: hidden; background: var(--mj-bg-surface); }
    .chat-col { flex: 1; min-width: 0; min-height: 0; display: flex; flex-direction: column; }
    .chat-rail-head { padding: var(--mj-space-3); border-bottom: 1px solid var(--mj-border-default); display: flex; flex-direction: column; gap: var(--mj-space-2); flex: none; }
    .chat-rail-list { flex: 1; min-height: 0; overflow-y: auto; padding: var(--mj-space-2) var(--mj-space-1-5); display: flex; flex-direction: column; gap: var(--mj-space-0-5); }
    .chat-item {
      width: 100%; text-align: left; display: flex; align-items: flex-start; gap: var(--mj-space-2);
      padding: var(--mj-space-2) var(--mj-space-2-5); border-radius: var(--mj-radius-md);
    }
    .chat-item:hover { background: var(--mj-bg-surface-hover); }
    .chat-item[aria-current="true"] { background: var(--mjc-bg-selected); }

    .chat-bar {
      flex: none; padding: var(--mj-space-2-5) var(--mj-space-6); border-bottom: 1px solid var(--mj-border-default);
      display: flex; align-items: center; justify-content: space-between; gap: var(--mj-space-2-5); flex-wrap: wrap;
    }
    .chat-feed { flex: 1; min-height: 0; overflow-y: auto; padding: var(--mj-space-5) var(--mj-space-6); display: flex; flex-direction: column; gap: var(--mj-space-3-5); }
    .day-div { display: flex; align-items: center; gap: var(--mj-space-3); font-size: var(--mj-text-xs); font-weight: 600; color: var(--mj-text-muted); }
    .day-div::before, .day-div::after { content: ''; flex: 1; height: 1px; background: var(--mj-border-subtle); }

    .msg-row { display: flex; align-items: flex-start; gap: var(--mj-space-3); padding: var(--mj-space-1-5) var(--mj-space-2); border-radius: var(--mj-radius-lg); }
    .msg-row:hover { background: var(--mj-bg-surface-card); }
    /* AI responses use a clean sunken background + subtle full border (zero thick left borders!) */
    .msg-row.ai-row { padding: var(--mj-space-3) var(--mj-space-3-5); background: var(--mj-bg-surface-sunken); border: 1px solid var(--mj-border-default); }
    .msg-main { flex: 1; min-width: 0; }
    .msg-body { margin-top: var(--mj-space-1); line-height: 1.55; max-width: 100ch; overflow-wrap: anywhere; }
    .msg-body mj-markdown, .ai-msg-text mj-markdown, .reply-body mj-markdown, .doc-preview mj-markdown { display: block; font: inherit; color: inherit; line-height: inherit; }
    .msg-body mj-markdown.mjc-inline-md, .msg-body mj-markdown.mjc-inline-md .mj-markdown-container, .msg-body mj-markdown.mjc-inline-md .mj-markdown-container > p,
    .reply-body mj-markdown.mjc-inline-md, .reply-body mj-markdown.mjc-inline-md .mj-markdown-container, .reply-body mj-markdown.mjc-inline-md .mj-markdown-container > p { display: inline; margin: 0; }
    .mjc-mention-pill {
      display: inline-flex; align-items: center; gap: var(--mj-space-1);
      padding: 2px var(--mj-space-2-5); margin: 0 var(--mj-space-1-5) 0 0;
      border-radius: var(--mj-radius-full); font-size: var(--mj-text-xs); font-weight: 600; line-height: 1.35;
      color: var(--mj-text-inverse); vertical-align: baseline; white-space: nowrap;
      box-shadow: var(--mj-shadow-sm);
    }
    .mjc-mention-pill.agent { background: var(--mjc-mention-agent-bg); border: 1.5px solid var(--mjc-mention-agent-border); }
    .mjc-mention-pill.user { background: var(--mjc-mention-user-bg); border: 1.5px solid var(--mjc-mention-user-border); }
    .mjc-mention-pill i { font-size: 11px; opacity: 0.95; }
    .mjc-mention-pill-img { width: 14px; height: 14px; border-radius: var(--mj-radius-full); object-fit: cover; flex: none; }
    .msg-body .mj-markdown-container, .ai-msg-text .mj-markdown-container, .reply-body .mj-markdown-container, .doc-preview .mj-markdown-container { font: inherit; color: inherit; line-height: inherit; }
    .msg-body .mj-markdown-container > :first-child, .ai-msg-text .mj-markdown-container > :first-child, .reply-body .mj-markdown-container > :first-child, .doc-preview .mj-markdown-container > :first-child { margin-top: 0; }
    .msg-body .mj-markdown-container > :last-child, .ai-msg-text .mj-markdown-container > :last-child, .reply-body .mj-markdown-container > :last-child, .doc-preview .mj-markdown-container > :last-child { margin-bottom: 0; }
    .msg-body .mj-markdown-container p, .ai-msg-text .mj-markdown-container p, .reply-body .mj-markdown-container p { margin: 0 0 var(--mj-space-2); }
    .msg-body .mj-markdown-container ul, .msg-body .mj-markdown-container ol, .ai-msg-text .mj-markdown-container ul, .ai-msg-text .mj-markdown-container ol { margin: 0 0 var(--mj-space-2); padding-left: var(--mj-space-5); }
    .msg-body .mj-markdown-container li + li, .ai-msg-text .mj-markdown-container li + li { margin-top: var(--mj-space-1); }
    .msg-body .mj-markdown-container code, .ai-msg-text .mj-markdown-container code { font-size: 0.9em; padding: 1px 4px; border-radius: var(--mj-radius-sm); background: var(--mj-bg-surface-sunken); }
    .msg-body .mj-markdown-container pre, .ai-msg-text .mj-markdown-container pre { margin: var(--mj-space-2) 0; padding: var(--mj-space-2-5) var(--mj-space-3); border-radius: var(--mj-radius-md); background: var(--mj-bg-surface-sunken); border: 1px solid var(--mj-border-subtle); overflow-x: auto; }
    .msg-body .mj-markdown-container pre code, .ai-msg-text .mj-markdown-container pre code { padding: 0; background: transparent; }
    .msg-acts { display: flex; align-items: center; gap: var(--mj-space-1); flex-wrap: wrap; margin-top: var(--mj-space-1-5); }
    .msg-act {
      display: inline-flex; align-items: center; gap: var(--mj-space-1); padding: var(--mj-space-1) var(--mj-space-2); border-radius: var(--mj-radius-md);
      font-size: var(--mj-text-xs); font-weight: 600; color: var(--mj-text-muted);
    }
    .msg-act:hover { background: var(--mj-bg-surface-hover); color: var(--mj-text-primary); }

    /* Sunken containers for quotes, branch links, and folded replies (zero thick left borders) */
    .quote-box {
      padding: var(--mj-space-2-5) var(--mj-space-3); border-radius: var(--mj-radius-md);
      background: var(--mj-bg-surface-sunken); border: 1px solid var(--mj-border-subtle);
      font-size: var(--mj-text-sm); color: var(--mj-text-secondary);
    }
    .replies-box {
      margin-top: var(--mj-space-2); padding: var(--mj-space-2) var(--mj-space-3); border-radius: var(--mj-radius-md);
      background: var(--mj-bg-surface-sunken); border: 1px solid var(--mj-border-subtle);
      display: flex; flex-direction: column; gap: var(--mj-space-2-5);
    }
    .fork-pill {
      display: inline-flex; align-items: center; gap: var(--mj-space-1-5); padding: var(--mj-space-1) var(--mj-space-2-5); border-radius: var(--mj-radius-md);
      background: var(--mj-bg-surface-sunken); border: 1px solid var(--mj-border-default);
      font-size: var(--mj-text-xs); color: var(--mj-text-secondary); margin-top: var(--mj-space-1-5);
    }
    .fork-pill:hover { border-color: var(--mjc-brand-border); color: var(--mj-text-primary); }
    .fork-pill strong { color: var(--mj-brand-primary); }

    .receipt-box {
      margin-top: var(--mj-space-2); border: 1px solid var(--mj-border-default);
      border-radius: var(--mj-radius-md); background: var(--mj-bg-surface); font-size: var(--mj-text-xs); max-width: 560px;
    }
    .receipt-box > summary {
      list-style: none; display: flex; align-items: center; gap: var(--mj-space-2); padding: var(--mj-space-2) var(--mj-space-3);
      cursor: pointer; color: var(--mj-text-secondary); user-select: none;
    }
    .receipt-box > summary::-webkit-details-marker { display: none; }
    .receipt-list { border-top: 1px solid var(--mj-border-subtle); padding: var(--mj-space-2) var(--mj-space-2-5); display: flex; flex-direction: column; gap: var(--mj-space-1-5); }
    .receipt-item {
      display: flex; align-items: center; gap: var(--mj-space-2); width: 100%; text-align: left;
      padding: var(--mj-space-1-5) var(--mj-space-2); border-radius: var(--mj-radius-md); border: 1px solid var(--mj-border-subtle); background: var(--mj-bg-surface-card);
    }
    .receipt-item:hover { border-color: var(--mj-border-strong); background: var(--mj-bg-surface-hover); }

    /* Audience-locked Pinned Bottom Composer */
    .composer-wrap { flex: none; padding: var(--mj-space-2-5) var(--mj-space-6) var(--mj-space-3-5); background: var(--mj-bg-surface); border-top: 1px solid var(--mj-border-subtle); }
    .composer-card {
      border: 1.5px solid var(--mj-border-strong); border-radius: var(--mj-radius-lg);
      background: var(--mj-bg-surface); overflow: hidden;
      transition: border-color var(--mj-transition-fast), box-shadow var(--mj-transition-fast);
    }
    .composer-card:focus-within { border-color: var(--mj-brand-primary); box-shadow: 0 0 0 3px var(--mjc-brand-subtle); }
    .aud-bar {
      display: flex; align-items: center; gap: var(--mj-space-2); flex-wrap: wrap;
      padding: var(--mj-space-2) var(--mj-space-3); font-size: var(--mj-text-xs); line-height: 1.4;
      background: var(--mj-bg-surface-sunken); color: var(--mj-text-secondary);
      border-bottom: 1px solid var(--mj-border-subtle);
    }
    .aud-bar.shared { background: var(--mjc-shared-bg); color: var(--mjc-shared); border-bottom-color: var(--mjc-shared-border); }
    .aud-bar.team { background: var(--mjc-team-bg); color: var(--mjc-team); border-bottom-color: var(--mjc-team-border); }
    .aud-bar.private { background: var(--mjc-private-bg); color: var(--mjc-private); border-bottom-color: var(--mjc-private-border); }
    .composer-inner { padding: var(--mj-space-2) var(--mj-space-2-5) var(--mj-space-2) var(--mj-space-3); display: flex; flex-direction: column; gap: var(--mj-space-2); }
    .composer-ta { width: 100%; border: 0; background: transparent; resize: none; outline: none; font-size: var(--mj-text-base); min-height: 24px; max-height: 110px; }
    .composer-ta:focus-visible { box-shadow: none; }
    .composer-foot { display: flex; align-items: center; justify-content: space-between; gap: var(--mj-space-2); }
    .readonly-bar {
      display: flex; align-items: center; gap: var(--mj-space-2); padding: var(--mj-space-3) var(--mj-space-3-5);
      border-radius: var(--mj-radius-md); background: var(--mj-bg-surface-sunken);
      border: 1px solid var(--mj-border-default); color: var(--mj-text-secondary); font-size: var(--mj-text-sm);
    }

    /* Collapsible Right Panel: Files in Scope */
    .scope-panel {
      width: 280px; flex: none; background: var(--mj-bg-surface-card);
      border-left: 1px solid var(--mj-border-default);
      display: flex; flex-direction: column; overflow-y: auto; padding: var(--mj-space-3-5); gap: var(--mj-space-2-5);
    }

    /* Private Ask Assistant Push / Slide Panel */
    .assistant-panel {
      width: 390px; flex: none; background: var(--mj-bg-surface);
      border-left: 1px solid var(--mj-border-default);
      display: flex; flex-direction: column; min-height: 0;
    }
    @container app (min-width: 720px) and (max-width: 1359px) {
      .assistant-panel { position: absolute; top: 0; right: 0; bottom: 0; z-index: 15; box-shadow: var(--mj-shadow-lg); }
    }
    .assistant-head { padding: var(--mj-space-3) var(--mj-space-4); border-bottom: 1px solid var(--mj-border-default); display: flex; align-items: center; gap: var(--mj-space-2); }
    .assistant-ctrl { padding: var(--mj-space-2-5) var(--mj-space-4); border-bottom: 1px solid var(--mj-border-subtle); display: flex; flex-direction: column; gap: var(--mj-space-2); background: var(--mj-bg-surface-card); }
    .assistant-body { flex: 1; min-height: 0; overflow-y: auto; padding: var(--mj-space-3-5) var(--mj-space-4); display: flex; flex-direction: column; gap: var(--mj-space-3); }

    /* =====================================================================
       Native Dialogs: Right Slide-Over Drawers, Centered Modals, Mobile Bottom Sheets
       (Follows Modern Web Guidance: native <dialog>, overscroll containment, closedby="any")
       ===================================================================== */
    dialog:modal {
      overscroll-behavior: contain;
      border: 1px solid var(--mj-border-default);
      background: var(--mj-bg-surface);
      color: var(--mj-text-primary);
      box-shadow: var(--mj-shadow-2xl);
      padding: 0;
    }
    dialog::backdrop {
      overflow: hidden;
      overscroll-behavior: contain;
      background: var(--mj-bg-overlay);
      backdrop-filter: blur(2px);
    }
    dialog.modal[open] {
      display: flex; flex-direction: column;
      border-radius: var(--mj-radius-xl);
      max-width: min(540px, calc(100vw - 32px)); width: 100%; max-height: 86vh;
    }
    /* Right Slide-Over Drawer for File, Task, Meeting, People inspection */
    dialog.drawer[open] {
      position: fixed;
      top: var(--d-top, 0px);
      right: var(--d-right, 0px);
      bottom: var(--d-bottom, 0px);
      left: auto;
      margin: 0;
      width: min(460px, var(--d-maxw, 100vw));
      height: auto;
      max-height: none;
      border-width: 0 0 0 1px;
      border-radius: 0;
      display: flex;
      flex-direction: column;
      animation: drawer-in 180ms cubic-bezier(0.2, 0, 0, 1);
    }


    /* Phone bottom sheet */
    dialog.sheet[open] {
      position: fixed;
      inset: auto;
      left: var(--s-left, 0);
      bottom: var(--s-bottom, 0);
      width: var(--s-width, 100%);
      max-width: none;
      max-height: var(--s-max, 84vh);
      margin: 0;
      display: flex; flex-direction: column;
      border-width: 1px 0 0;
      border-radius: var(--mj-radius-lg) var(--mj-radius-lg) var(--s-rad, 0) var(--s-rad, 0);
      animation: sheet-up 200ms ease;
    }
    dialog.sheet::before {
      content: ''; flex: none; width: 36px; height: 4px; border-radius: var(--mj-radius-sm);
      background: var(--mj-border-strong); margin: var(--mj-space-2-5) auto var(--mj-space-0-5);
    }
    dialog.sheet::backdrop {
      clip-path: inset(var(--s-top, 0px) var(--s-right, 0px) var(--s-bottom, 0px) var(--s-left, 0px) round var(--s-cliprad, 0px));
    }


    .dlg-head {
      flex: none; display: flex; align-items: center; justify-content: space-between;
      gap: var(--mj-space-3); padding: var(--mj-space-4) var(--mj-space-5) var(--mj-space-3-5); border-bottom: 1px solid var(--mj-border-default);
    }
    .dlg-head h1, .dlg-head h2 { font-size: var(--mj-text-lg); font-weight: 700; letter-spacing: -0.01em; display: flex; align-items: center; gap: var(--mj-space-2); min-width: 0; }
    dialog form { flex: 1; min-height: 0; display: flex; flex-direction: column; }
    .dlg-body { flex: 1; min-height: 0; overflow-y: auto; padding: var(--mj-space-4) var(--mj-space-5); display: flex; flex-direction: column; gap: var(--mj-space-3-5); }
    .dlg-body > * { flex-shrink: 0; }
    .dlg-foot {
      flex: none; display: flex; align-items: center; gap: var(--mj-space-2); flex-wrap: wrap;
      padding: var(--mj-space-3) var(--mj-space-5) var(--mj-space-4); border-top: 1px solid var(--mj-border-default); background: var(--mj-bg-surface-card);
    }
    .dlg-foot:empty { display: none; }

    /* Native Popover (Space Switcher, Mention Menu, MJE App Switcher) */
    [popover] {
      margin: 0; padding: 0; border: 1px solid var(--mj-border-default);
      border-radius: var(--mj-radius-lg); background: var(--mj-bg-surface);
      color: var(--mj-text-primary); box-shadow: var(--mj-shadow-lg);
    }
    @supports not selector(:popover-open) { [popover]:not(.\\:popover-open) { display: none; } }
    #pop:is(:popover-open, .\\:popover-open) { position: fixed; inset: auto; display: flex; flex-direction: column; overflow: hidden; }
    .pop-pad { padding: var(--mj-space-1-5); display: flex; flex-direction: column; gap: var(--mj-space-0-5); }
    .pop-item {
      display: flex; align-items: center; gap: var(--mj-space-2-5); width: 100%; text-align: left;
      padding: var(--mj-space-2) var(--mj-space-2-5); border-radius: var(--mj-radius-sm); font-size: var(--mj-text-sm); font-weight: 500;
    }
    .pop-item:hover { background: var(--mj-bg-surface-hover); }
    .pop-sep { border: 0; border-top: 1px solid var(--mj-border-subtle); margin: var(--mj-space-1) 0; }

    /* Share Check & Settings helpers */
    .fix-box {
      display: grid; gap: var(--mj-space-1-5); margin: var(--mj-space-1-5) 0 0 var(--mj-space-6); padding: var(--mj-space-2-5) var(--mj-space-3);
      border: 1px solid var(--mj-border-default); border-radius: var(--mj-radius-md);
      background: var(--mj-bg-surface-card); font-size: var(--mj-text-sm);
    }
    .fix-box del { color: var(--mj-text-muted); }
    .fix-box ins { text-decoration: none; font-weight: 500; color: var(--mj-text-primary); }
    .facts { display: grid; grid-template-columns: 96px minmax(0, 1fr); gap: 0 var(--mj-space-4); margin: 0; }
    .facts dt, .facts dd { display: flex; align-items: center; min-height: 36px; margin: 0; min-width: 0; }
    .facts dt { font-size: var(--mj-text-sm); font-weight: 500; color: var(--mj-text-muted); }
    .facts dd { gap: var(--mj-space-2); flex-wrap: wrap; }
    .opt {
      display: flex; gap: var(--mj-space-2-5); align-items: flex-start; padding: var(--mj-space-2-5) var(--mj-space-3);
      border: 1px solid var(--mj-border-default); border-radius: var(--mj-radius-md); cursor: pointer;
    }
    .opt:has(input:checked) { border-color: var(--mj-brand-primary); background: var(--mjc-bg-selected); }
    .opt input { margin-top: var(--mj-space-1); flex: none; }
    .pick-grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(42px, 1fr)); gap: var(--mj-space-2); }
    .pick-grid label {
      display: grid; place-items: center; height: 42px;
      border: 1px solid var(--mj-border-default); border-radius: var(--mj-radius-md); cursor: pointer;
    }
    .pick-grid label:has(input:checked) { border-color: var(--mj-brand-primary); box-shadow: 0 0 0 2px var(--mj-brand-primary); }
    .pick-grid input { position: absolute; opacity: 0; width: 1px; height: 1px; }
    details.team-cost {
      border: 1px solid var(--mjc-team-border); border-radius: var(--mj-radius-md); background: var(--mjc-team-bg);
    }
    details.team-cost > summary { cursor: pointer; padding: var(--mj-space-2-5) var(--mj-space-3); font-weight: 600; display: flex; align-items: center; gap: var(--mj-space-2); }
    details.team-cost > .facts { padding: 0 var(--mj-space-3) var(--mj-space-3); }
    .doc-preview {
      padding: var(--mj-space-3-5) var(--mj-space-4); border-radius: var(--mj-radius-md);
      background: var(--mj-bg-surface-sunken); border: 1px solid var(--mj-border-subtle);
      font-size: var(--mj-text-sm); line-height: 1.6; color: var(--mj-text-secondary);
    }
    .signoff-card {
      padding: var(--mj-space-3) var(--mj-space-3-5); border-radius: var(--mj-radius-md);
      border: 1px solid color-mix(in srgb, var(--mj-brand-primary) 50%, var(--mj-border-default));
      background: var(--mj-bg-surface-card); display: flex; flex-direction: column; gap: var(--mj-space-2);
    }

    /* Phone Bottom Navigation */
    .phone-nav {
      display: none; flex: none; height: 56px; background: var(--mj-bg-surface);
      border-top: 1px solid var(--mj-border-default); grid-template-columns: repeat(5, 1fr);
    }
    .phone-nav button {
      display: flex; flex-direction: column; align-items: center; justify-content: center; gap: var(--mj-space-1);
      font-size: var(--mj-text-xs); font-weight: 600; color: var(--mj-text-muted);
    }
    .phone-nav button[aria-current="page"] { color: var(--mj-brand-primary); box-shadow: inset 0 2.5px 0 var(--mj-brand-primary); }

    /* Toast */
    .toast {
      position: fixed; bottom: 20px; right: 24px; z-index: 90;
      display: flex; align-items: center; gap: var(--mj-space-2); padding: var(--mj-space-2-5) var(--mj-space-4);
      border-radius: var(--mj-radius-full); background: var(--mj-text-primary); color: var(--mj-bg-surface);
      box-shadow: var(--mj-shadow-lg); font-size: var(--mj-text-sm); font-weight: 600;
    }
    .toast-undo { margin-left: var(--mj-space-1-5); padding: var(--mj-space-1) var(--mj-space-2-5); border-radius: var(--mj-radius-full); font: inherit; font-weight: 700; color: color-mix(in srgb, var(--mj-bg-surface) 65%, var(--mj-brand-primary)); text-decoration: underline; text-underline-offset: 3px; }
    .toast-undo:hover { background: color-mix(in srgb, var(--mj-bg-surface) 12%, transparent); }

    /* Utilities */
    .row { display: flex; align-items: center; gap: var(--mj-space-2); }
    .col { display: flex; flex-direction: column; gap: var(--mj-space-3); }
    .grow { flex: 1; min-width: 0; }
    .ellipsis { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
    .muted { color: var(--mj-text-muted); }
    .secondary { color: var(--mj-text-secondary); }
    .late { color: var(--mj-status-error-text); font-weight: 600; }
    .t-xs { font-size: var(--mj-text-xs); }
    .t-sm { font-size: var(--mj-text-sm); }
    .fw6 { font-weight: 600; }
    .fw7 { font-weight: 700; }
    .unread-dot { width: 7px; height: 7px; border-radius: var(--mj-radius-full); background: var(--mj-brand-primary); flex: none; }
    .form-field { display: flex; flex-direction: column; gap: var(--mj-space-1-5); }
    .form-field label { font-size: var(--mj-text-xs); font-weight: 600; color: var(--mj-text-secondary); }

    /* Review pass: timeline, sortable headers, status marks, counts */
    .msg-row.mine, .msg-row.mine:hover { background: var(--mjc-bg-selected); }
    .tl { list-style: none; margin: 0; padding: 0; display: flex; flex-direction: column; }
    .tl-group { display: grid; grid-template-columns: 136px 17px minmax(0, 1fr); gap: 0 var(--mj-space-3); position: relative; padding-bottom: var(--mj-space-4); }
    .tl-group:last-child { padding-bottom: 0; }
    .tl-group::before { content: ''; position: absolute; left: 156px; top: 10px; bottom: -10px; width: 1px; background: var(--mj-border-strong); }
    .tl-group:last-child::before { display: none; }
    .tl-date { display: flex; flex-direction: column; text-align: right; }
    .tl-dot { width: 11px; height: 11px; margin: var(--mj-space-1-5) var(--mj-space-1) 0; border-radius: var(--mj-radius-full); background: var(--mj-bg-surface); border: 2px solid var(--mjc-border-control); position: relative; z-index: 1; }
    .tl-group.now .tl-dot { border-color: var(--mj-brand-primary); background: var(--mj-brand-primary); }
    .tl-group.is-late .tl-dot { border-color: var(--mj-status-error-text); }
    .tl-items { display: flex; flex-direction: column; gap: var(--mj-space-1-5); }
    .tl-item { width: 100%; text-align: left; display: flex; align-items: center; gap: var(--mj-space-2-5); padding: var(--mj-space-2) var(--mj-space-3); border: 1px solid var(--mj-border-default); border-radius: var(--mj-radius-md); background: var(--mj-bg-surface); transition: background var(--mj-transition-fast), border-color var(--mj-transition-fast); }
    .tl-item:hover { background: var(--mj-bg-surface-hover); border-color: var(--mj-border-strong); }
    .th-sort { display: inline-flex; align-items: center; gap: var(--mj-space-1); font: inherit; letter-spacing: inherit; text-transform: inherit; color: inherit; padding: var(--mj-space-0-5) var(--mj-space-1-5); margin: -2px -5px; border-radius: var(--mj-radius-sm); }
    .th-sort:hover { color: var(--mj-text-primary); background: var(--mj-bg-surface-hover); }
    th[aria-sort="ascending"] .th-sort, th[aria-sort="descending"] .th-sort { color: var(--mj-text-primary); }
    .st-mark { display: inline-flex; align-items: center; gap: var(--mj-space-1); flex: none; font-size: var(--mj-text-xs); font-weight: 600; }
    .st-mark.paused { color: var(--mj-status-warning-text); }
    .st-mark.closed { color: var(--mj-text-muted); }
    .counts { display: inline-flex; align-items: stretch; border: 1px solid var(--mj-border-default); border-radius: var(--mj-radius-md); background: var(--mj-bg-surface); font-size: var(--mj-text-xs); color: var(--mj-text-secondary); }
    .counts > span { display: inline-flex; align-items: baseline; gap: var(--mj-space-1-5); padding: var(--mj-space-1-5) var(--mj-space-3); white-space: nowrap; }
    .counts > span + span { border-left: 1px solid var(--mj-border-default); }
    .counts strong { font-size: var(--mj-text-base); color: var(--mj-text-primary); }
    .icon-btn[aria-current="page"] { background: var(--mjc-brand-subtle); color: var(--mj-brand-primary); }
    @container app (max-width: 719px) {
      .tl-group { grid-template-columns: 84px 17px minmax(0, 1fr); gap: 0 var(--mj-space-2); }
      .tl-group::before { left: 100px; }
      .home-tabs .tab { padding-left: var(--mj-space-2); padding-right: var(--mj-space-2); gap: var(--mj-space-1); }
    }

    /* Leadership review additions */
    .o-bar { flex: none; display: block; width: 96px; height: 6px; border-radius: var(--mj-radius-full); background: var(--mj-bg-surface-sunken); border: 1px solid var(--mj-border-default); overflow: hidden; }
    .o-bar > span { display: block; height: 100%; border-radius: var(--mj-radius-full); background: var(--mj-brand-primary); }
    .o-bar.warn > span { background: var(--mj-status-warning-text); }
    .o-bar.ok > span { background: var(--mj-status-success-text); }
    .o-bar.idle > span { background: var(--mj-text-muted); }
    .o-bar.big { width: 100%; height: 10px; }
    .o-measure { display: flex; flex-direction: column; gap: var(--mj-space-2); padding: var(--mj-space-3-5); border: 1px solid var(--mj-border-default); border-radius: var(--mj-radius-md); background: var(--mj-bg-surface-sunken); }
    .o-measure .o-bar { background: var(--mj-bg-surface); }
    .o-val { font-size: var(--mj-text-xl); font-weight: 700; color: var(--mj-text-primary); line-height: 1.2; }
    .o-tick { flex: none; width: 16px; height: 16px; border-radius: 50%; border: 1.5px solid var(--mj-border-strong); display: inline-flex; align-items: center; justify-content: center; }
    .o-tick.on { border-color: var(--mj-status-success-text); color: var(--mj-status-success-text); }
    .o-tick svg { width: 10px; height: 10px; }
    .o-pick { max-height: 180px; overflow: auto; padding: var(--mj-space-2) var(--mj-space-2-5); border: 1px solid var(--mj-border-default); border-radius: var(--mj-radius-md); }
    .o-grid { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: var(--mj-space-3); }
    .clamp2 { display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; overflow: hidden; }
    .f-cell { display: flex; align-items: center; gap: var(--mj-space-2-5); }
    .f-cell .f-open { flex: 1; min-width: 0; width: auto; }
    .ver-toggle { flex: none; display: inline-flex; align-items: center; gap: var(--mj-space-1-5); padding: var(--mj-space-1) var(--mj-space-2-5); border-radius: var(--mj-radius-md); border: 1px solid var(--mj-border-default); background: var(--mj-bg-surface); color: var(--mj-text-secondary); font-size: var(--mj-text-xs); font-weight: 600; white-space: nowrap; }
    .ver-toggle:hover, .ver-toggle[aria-expanded="true"] { background: var(--mj-bg-surface-hover); color: var(--mj-text-primary); border-color: var(--mj-border-strong); }
    table.mjc-table tr.ver-row > td { padding: 0 var(--mj-space-3-5) var(--mj-space-2-5) var(--mj-space-14); background: var(--mj-bg-surface-sunken); }
    table.mjc-table tbody tr.ver-row:hover td { background: var(--mj-bg-surface-sunken); }
    .ver-list { list-style: none; margin: 0; padding: 0; display: flex; flex-direction: column; }
    .ver-list > li { display: flex; align-items: center; gap: var(--mj-space-2-5); padding: var(--mj-space-1-5) 0; border-top: 1px solid var(--mj-border-subtle); }
    .ver-list > li:first-child { border-top: 0; }
    .ver-list.in-drawer { border: 1px solid var(--mj-border-default); border-radius: var(--mj-radius-md); padding: var(--mj-space-0-5) var(--mj-space-3); }
    .ver-n { flex: none; min-width: 30px; font-size: var(--mj-text-xs); font-weight: 700; color: var(--mj-text-secondary); font-variant-numeric: tabular-nums; }
    .aud-note { display: flex; align-items: center; gap: var(--mj-space-2); padding: var(--mj-space-2) var(--mj-space-3); border-radius: var(--mj-radius-md); border: 1px solid var(--mj-border-default); background: var(--mj-bg-surface-sunken); font-size: var(--mj-text-sm); color: var(--mj-text-secondary); }
    .aud-note.ext { border-color: var(--mj-status-warning-border); background: var(--mj-status-warning-bg); color: var(--mj-status-warning-text); }
    .contact { display: flex; flex-wrap: wrap; gap: var(--mj-space-0-5) var(--mj-space-3-5); margin-top: var(--mj-space-0-5); }
    .contact a, .aud-note a { color: var(--mj-text-link); text-decoration: underline; text-underline-offset: 2px; overflow-wrap: anywhere; }
    a.icon-btn { display: inline-flex; align-items: center; justify-content: center; }
    @container app (max-width: 719px) {
      .f-cell { flex-wrap: wrap; }
      table.mjc-table tr.ver-row > td { padding-left: var(--mj-space-3-5); }
    }

    /* Gap pass: editor, outcome cards, link button */
    dialog.modal.wide[open] { max-width: min(920px, calc(100vw - 32px)); height: 86vh; }
    .ed-wrap { flex: 1 1 auto !important; min-height: 220px; display: flex; flex-direction: column; border: 1px solid var(--mj-border-default); border-radius: var(--mj-radius-md); overflow: hidden; }
    .ed-tools { display: flex; gap: var(--mj-space-0-5); padding: var(--mj-space-1) var(--mj-space-1-5); border-bottom: 1px solid var(--mj-border-default); background: var(--mj-bg-surface-sunken); }
    .ed-page { flex: 1; min-height: 0; overflow-y: auto; padding: var(--mj-space-5) var(--mj-space-7); background: var(--mj-bg-surface); font-size: var(--mj-text-base); line-height: 1.6; color: var(--mj-text-primary); }
    .ed-page:focus-visible { outline: 2px solid var(--mj-brand-primary); outline-offset: -2px; }
    .ed-page p { margin: 0 0 var(--mj-space-3); }
    .ed-page h2 { font-size: var(--mj-text-xl); font-weight: 700; margin: var(--mj-space-1) 0 var(--mj-space-2-5); }
    .ed-page ul { margin: 0 0 var(--mj-space-3); padding-left: var(--mj-space-6); list-style: disc; }
    .o-card { overflow: hidden; }
    .o-head { display: flex; align-items: center; gap: var(--mj-space-2-5); padding: var(--mj-space-2-5) var(--mj-space-3-5); }
    .o-title { flex: 1; min-width: 0; text-align: left; border-radius: var(--mj-radius-md); padding: var(--mj-space-0-5) var(--mj-space-1); }
    .o-title:hover .row-title { text-decoration: underline; }
    .o-pct { font-variant-numeric: tabular-nums; min-width: 38px; text-align: right; }
    .o-kids { border-top: 1px solid var(--mj-border-subtle); }
    .link-btn { color: var(--mj-text-link); text-decoration: underline; text-underline-offset: 2px; font-size: inherit; }

    /* Agreed pass */
    .me-btn { border-radius: 50%; display: inline-flex; }
    .me-btn:hover .av { box-shadow: 0 0 0 2px var(--mj-border-strong); }
    .bulk-bar { display: flex; align-items: center; flex-wrap: wrap; gap: var(--mj-space-2); padding: var(--mj-space-2) var(--mj-space-3); border-radius: var(--mj-radius-md); border: 1px solid var(--mj-brand-primary); background: var(--mjc-bg-selected); }
    table.mjc-table th.sel, table.mjc-table td.sel { width: 36px; padding-right: 0; }
    table.mjc-table .sel input, .task-row .tick input { width: 18px; height: 18px; cursor: pointer; accent-color: var(--mj-brand-primary); }
    table.mjc-table tr.is-sel > td, table.mjc-table tr.is-sel > th { background: var(--mjc-bg-selected); }

    /* Polish pass: one rhythm for every side panel */
    .me-over > summary { cursor: pointer; color: var(--mj-text-link); padding: var(--mj-space-1) 0; }
    .me-over[open] > summary { margin-bottom: var(--mj-space-1-5); }
    dialog.drawer .dlg-body { gap: var(--mj-space-6); }
    dialog.drawer .dlg-body > section.col, dialog.drawer .dlg-body > fieldset { gap: var(--mj-space-2) !important; }
    dialog.drawer .dlg-body .sec-head { margin-bottom: 0; flex-wrap: nowrap; }
    dialog.drawer .dlg-body .sec-title { font-size: var(--mj-text-sm); letter-spacing: 0; color: var(--mj-text-primary); }
    dialog.drawer .dlg-body .sec-title > svg { color: var(--mj-text-muted); flex: none; }
    dialog.drawer .dlg-body > dl.facts { margin: -6px 0; }
    dialog.drawer .dlg-foot { flex-wrap: nowrap; }
    dialog.drawer .dlg-foot .btn { white-space: nowrap; }
    .link-card { padding: var(--mj-space-2-5) var(--mj-space-3); text-align: left; box-shadow: none; width: 100%; }
    .link-card:hover { background: var(--mj-bg-surface-hover); border-color: var(--mj-border-strong); }
    .check-list { display: flex; flex-direction: column; border: 1px solid var(--mj-border-default); border-radius: var(--mj-radius-md); padding: var(--mj-space-0-5) var(--mj-space-3); }
    .check-list > label { padding: var(--mj-space-2) 0; border-top: 1px solid var(--mj-border-subtle); align-items: flex-start; }
    .check-list > label:first-child { border-top: 0; }
    .check-list > label input { margin-top: var(--mj-space-1); flex: none; }
    .f-cell { flex-direction: row; flex-wrap: wrap; align-items: center; gap: 0 var(--mj-space-2); min-width: 220px; }
    .f-cell .f-open { flex: 1 0 100%; }
    .f-cell .f-open + * { margin-left: var(--mj-space-10); }
    .f-cell > .chip { margin-bottom: var(--mj-space-0-5); }
    .f-cell .ver-toggle { margin-top: -2px; margin-bottom: var(--mj-space-0-5); border: 0; background: none; padding: var(--mj-space-0-5) var(--mj-space-1); color: var(--mj-text-link); font-weight: 500; }
    .f-cell .ver-toggle:hover, .f-cell .ver-toggle[aria-expanded="true"] { background: var(--mj-bg-surface-hover); color: var(--mj-text-link); }

    /* Polish pass 2: phone sheet shares the panel rhythm; dialog footers follow one rule */
    dialog.sheet .dlg-body { gap: var(--mj-space-5); }
    dialog.sheet .dlg-body > section.col { gap: var(--mj-space-2) !important; }
    dialog.sheet .dlg-body .sec-head { margin-bottom: 0; }
    dialog.sheet .dlg-body .sec-title { font-size: var(--mj-text-sm); letter-spacing: 0; }
    dialog.sheet .dlg-body .sec-title > svg { color: var(--mj-text-muted); flex: none; }
    dialog.sheet .dlg-foot [data-act="dlg-close"]:not(:only-child):not([type="submit"]) { display: none; }
    dialog.modal .dlg-foot [data-act="dlg-close"] { margin-left: 0 !important; }
    dialog.modal .dlg-foot .danger-outline { margin-right: auto; }

    /* Files name cell: one line. Name truncates, versions and flag sit beside it */
    .mjc-table th:has(> .f-cell) { max-width: 0; width: 100%; }
    .f-cell { flex-wrap: nowrap; gap: var(--mj-space-2); min-width: 0; }
    .f-cell .f-open { flex: 0 1 auto; min-width: 0; }
    .f-cell .f-open + * { margin-left: 0; }
    .f-cell .f-open .row-title, .f-cell .f-open .show-narrow { white-space: nowrap; overflow: hidden; text-overflow: ellipsis; overflow-wrap: normal; }
    .f-cell > .chip, .f-cell .ver-toggle { flex: none; margin-top: 0; margin-bottom: 0; white-space: nowrap; }

    .mjc-table th:has(> .f-cell) { min-width: 0; }
    .f-cell .f-open .grow { min-width: 9ch !important; }
    .f-cell .ver-toggle { padding: var(--mj-space-0-5) var(--mj-space-0-5); gap: var(--mj-space-1); }
    @media (max-width: 1599px) { .f-cell .ver-word { display: none; } }

    .f-cell { align-items: flex-start; }
    .f-cell .f-open .show-narrow { display: block; }
    .f-cell > .chip, .f-cell .ver-toggle { margin-top: 1px; }

    @container app (max-width: 719px) {
      .f-cell { flex-wrap: wrap; gap: 0 var(--mj-space-2); }
      .f-cell .f-open { flex: 1 0 100%; }
      .f-cell .f-open + * { margin-left: var(--mj-space-10); }
      .f-cell .ver-word { display: none; }
      .f-cell .ver-toggle { padding-left: 0; }
    }

    .f-grid { grid-template-columns: repeat(auto-fill, minmax(260px, 1fr)); }
    .f-grid .card-btn { min-width: 0; }
    .f-grid-top { width: 100%; min-height: 26px; }
    .f-grid-line { display: block; width: 100%; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }

    .grid-cards { grid-template-columns: repeat(auto-fill, minmax(max(240px, calc((100% - 48px) / 5)), 1fr)); max-width: 1640px; }
    .f-grid { grid-template-columns: repeat(auto-fill, minmax(max(260px, calc((100% - 48px) / 5)), 1fr)); }
    .container:not(.wide) { margin-left: 0; margin-right: auto; }

    .since-bar { padding: var(--mj-space-3-5) var(--mj-space-5); gap: var(--mj-space-2-5) var(--mj-space-5); }
    .since-links { gap: var(--mj-space-2-5) var(--mj-space-2-5); }
    .since-links > strong { margin-right: var(--mj-space-1); color: var(--mj-text-primary); }
    .since-pill { padding: var(--mj-space-1-5) var(--mj-space-3); gap: var(--mj-space-2); font-size: var(--mj-text-sm); min-height: 32px; }

    .container.reflow { max-width: 1980px; display: grid; grid-template-columns: minmax(0, 1400px) minmax(320px, 560px); gap: var(--mj-space-5); align-items: start; }
    .brief-main { display: flex; flex-direction: column; gap: var(--mj-space-5); min-width: 0; }
    .brief-side { display: flex; flex-direction: column; gap: var(--mj-space-5); min-width: 0; }

    .facts dd.who-dd { flex-wrap: wrap; align-items: center; gap: var(--mj-space-1-5) var(--mj-space-2-5); }
    .who-names { display: contents; }
    .facts dt:has(+ dd.who-dd) { align-self: start; line-height: 36px; }
    .facts dd.who-dd { align-self: start; min-height: 36px; }
    .who-names > summary { display: inline-flex; align-items: center; gap: var(--mj-space-1); cursor: pointer; list-style: none; color: var(--mj-text-link); font-size: var(--mj-text-sm); font-weight: 500; padding: var(--mj-space-1) var(--mj-space-1-5); margin: -4px -6px; border-radius: var(--mj-radius-sm); }
    .who-names > summary::-webkit-details-marker { display: none; }
    .who-names > summary:hover { background: var(--mj-bg-surface-hover); }
    .who-names > summary > svg { transition: transform var(--mj-transition-fast); }
    .who-names[open] > summary > svg { transform: rotate(180deg); }
    .who-names > ul { flex: 1 0 100%; margin: 0; padding: 0 0 var(--mj-space-1); list-style: none; }
    .who-names > .who-grp { flex: 1 0 100%; margin: var(--mj-space-1) 0 0; font-weight: 600; text-transform: uppercase; letter-spacing: .04em; }

    .container.full { max-width: none; }

    .container:not(.wide) { margin-left: auto; margin-right: auto; }
    &.lay-full .container:not(.wide) { max-width: none; }

    .lay-btn[aria-pressed="true"] { background: var(--mjc-bg-selected); color: var(--mj-brand-primary); }
    @container app (max-width: 1499px) { .lay-btn { display: none; } }

    .tab-opt { margin-left: auto; flex: none; display: inline-flex; align-items: center; gap: var(--mj-space-1-5); height: 32px; padding: 0 var(--mj-space-2-5); border-radius: var(--mj-radius-md); border: 1px solid var(--mj-border-default); background: var(--mj-bg-surface); color: var(--mj-text-secondary); font-size: var(--mj-text-sm); font-weight: 500; white-space: nowrap; }
    .tab-opt:hover { background: var(--mj-bg-surface-hover); color: var(--mj-text-primary); border-color: var(--mj-border-strong); }
    .tab-opt[aria-pressed="true"] { background: var(--mjc-bg-selected); color: var(--mj-brand-primary); border-color: var(--mj-brand-primary); }

    .f-cell { align-items: center; }
    .f-cell > .chip, .f-cell .ver-toggle { margin-top: 0; }
    .f-cell .ver-toggle { line-height: 1; }
    .f-cell .ver-toggle > svg { display: block; flex: none; }
    tr.f-row { cursor: pointer; }
    tr.f-row:hover > * { background: var(--mj-bg-surface-hover); }
    .row-del { margin-left: var(--mj-space-1); color: var(--mj-text-muted); vertical-align: middle; }
    .row-del:hover { color: var(--mj-status-error-text); background: var(--mj-status-error-bg); }
    @container app (max-width: 719px) { .f-cell { align-items: flex-start; } .row-del { display: none; } }

    .ver-n { display: inline-flex; align-items: center; justify-content: center; min-width: 30px; height: 20px; padding: 0 var(--mj-space-2); border-radius: var(--mj-radius-full); background: var(--mj-bg-surface-hover); border: 1px solid var(--mj-border-default); font-size: var(--mj-text-xs); }
    .select { appearance: none; -webkit-appearance: none; padding-right: var(--mj-space-8); background-image: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='12' height='12' viewBox='0 0 24 24' fill='none' stroke='%2364748b' stroke-width='2.5' stroke-linecap='round' stroke-linejoin='round'%3E%3Cpolyline points='6 9 12 15 18 9'/%3E%3C/svg%3E"); background-repeat: no-repeat; background-position: right 11px center; }
    .tab-opt { margin-bottom: var(--mj-space-1-5); }
    .needs-pill { display: inline-flex; align-items: center; height: 26px; padding: 0 var(--mj-space-3); border-radius: var(--mj-radius-full); background: var(--mjc-brand-subtle); color: var(--mj-brand-primary); border: 1px solid var(--mj-brand-primary); }
    .contact a, .contact .link-btn { color: var(--mj-text-secondary); text-decoration: none; }
    .contact a:hover, .contact .link-btn:hover, .contact a:focus-visible, .contact .link-btn:focus-visible { color: var(--mj-text-link); text-decoration: underline; }
    .new-menu { position: relative; }
    .new-menu > summary { list-style: none; cursor: pointer; }
    .new-menu > summary::-webkit-details-marker { display: none; }
    .new-pop { position: absolute; right: 0; top: calc(100% + 6px); z-index: 30; min-width: 250px; border: 1px solid var(--mj-border-default); border-radius: var(--mj-radius-lg); background: var(--mj-bg-surface); box-shadow: var(--mj-shadow-lg); }
    .new-pop .pop-item { align-items: flex-start; }
    .new-pop .pop-item > svg { margin-top: var(--mj-space-0-5); flex: none; }

    .task-row.sub { position: relative; }
    .task-row.sub::before { content: ""; position: absolute; left: 19px; top: 0; height: 50%; width: 12px; border-left: 1.5px solid var(--mj-border-strong); border-bottom: 1.5px solid var(--mj-border-strong); border-bottom-left-radius: var(--mj-radius-md); }
    .subs > li:not(:last-child) > .task-row.sub::after { content: ""; position: absolute; left: 19px; top: 50%; bottom: 0; border-left: 1.5px solid var(--mj-border-strong); }
    .sub-new { display: flex; flex-direction: column; gap: var(--mj-space-1-5); }
    .sub-new input[type="date"] { width: 150px; flex: none; }
    .chat-item.is-pin { align-items: center; gap: var(--mj-space-2); padding-top: var(--mj-space-1-5); padding-bottom: var(--mj-space-1-5); min-height: 0; }
    .chat-item.is-pin .pin-ic { display: inline-flex; flex: none; color: var(--mj-text-muted); }
    .chat-item.is-pin .pin-ic svg { width: 13px; height: 13px; }
    .toolbar-r:has(> .counts) > .btn { height: 34px; }
    .toolbar-r > .counts { height: 34px; }
    .toolbar-r > .counts > span { padding-top: 0; padding-bottom: 0; align-items: center; }
    dialog.ghost { animation: none !important; transition: none !important; pointer-events: none; z-index: 40; }

    .set-actions { gap: var(--mj-space-3-5); }
    .set-actions .set-danger { padding-top: var(--mj-space-3-5); border-top: 1px solid var(--mj-border-subtle); }
    .set-actions .btn { flex: none; }

    .assistant-panel { overflow-y: auto; }
    .assistant-panel > * { flex-shrink: 0; }
    .assistant-panel > .assistant-body { flex: 1 1 auto; min-height: 150px; }
    .assistant-body > * { flex: none; }
    .assistant-ctrl { padding: var(--mj-space-2-5) var(--mj-space-4) var(--mj-space-3); gap: var(--mj-space-2); }
    .assistant-ctrl .select { height: 32px; font-size: var(--mj-text-sm); }
    @media (max-height: 760px) {
      .assistant-head { padding-top: var(--mj-space-2); padding-bottom: var(--mj-space-2); }
      .assistant-ctrl { padding-top: var(--mj-space-1-5); padding-bottom: var(--mj-space-2); gap: var(--mj-space-1-5); }
      .assistant-ctrl .select { height: 30px; }
    }

    .chat-item.is-pin { display: flex; flex: none; height: 34px; }

    .btn.danger:hover:not(:disabled), .btn.danger:focus-visible { background: var(--mj-status-error-hover); border-color: var(--mj-status-error-hover); color: var(--mj-status-on-error); }

    .sr-only { position: absolute; width: 1px; height: 1px; margin: -1px; padding: 0; overflow: hidden; clip-path: inset(50%); white-space: nowrap; border: 0; }
    .chat-feed > *, .composer-wrap > * { width: 100%; max-width: 920px; margin-inline: auto; flex: none; }
    .msg-row, .msg-row:hover, .msg-row.mine, .msg-row.mine:hover { background: none; }
    .msg-row.ai-row, .msg-row.ai-row:hover { background: var(--mj-bg-surface-sunken); }
    .msg-row:not(.ai-row) .msg-main { display: flex; flex-direction: column; align-items: flex-start; max-width: 78%; flex: 0 1 auto; }
    .msg-row:not(.ai-row) .msg-body { margin-top: var(--mj-space-1); padding: var(--mj-space-2) var(--mj-space-3); border-radius: var(--mj-radius-sm) var(--mj-radius-lg) var(--mj-radius-lg) var(--mj-radius-lg); background: var(--mj-bg-surface-card); border: 1px solid var(--mj-border-subtle); }
    .msg-row.mine { justify-content: flex-end; }
    .msg-row.mine .msg-main { align-items: flex-end; }
    .msg-row.mine .msg-body { border-radius: var(--mj-radius-lg) var(--mj-radius-sm) var(--mj-radius-lg) var(--mj-radius-lg); background: var(--mjc-bg-selected); border-color: transparent; }
    .msg-row.mine .msg-acts { justify-content: flex-end; }
    .msg-row .replies-box { align-self: stretch; }

    a.btn { text-decoration: none; }
    a.btn[aria-disabled] { opacity: .5; pointer-events: none; }

    .rail-fold { display: inline-flex; align-items: center; gap: var(--mj-space-1); margin-left: -4px; padding: var(--mj-space-0-5) var(--mj-space-1); border-radius: var(--mj-radius-sm, var(--mj-radius-sm)); font: inherit; letter-spacing: inherit; text-transform: inherit; color: inherit; }
    .rail-fold:hover { background: var(--mj-bg-surface-hover); color: var(--mj-text-primary); }
    .rail-fold svg { width: 12px; height: 12px; }

    .home-recent { margin-top: var(--mj-space-5); }
    .home-recent .grid-cards { grid-template-columns: repeat(auto-fill, minmax(max(300px, calc((100% - 36px) / 4)), 1fr)); max-width: none; }

    .home-switch { gap: var(--mj-space-1-5); flex-wrap: wrap; }
    .home-slot { min-height: 320px; }
    .home-slot[hidden] { display: none; }
    button.needs-pill { font: inherit; cursor: pointer; }
    button.needs-pill[aria-pressed="false"] { background: transparent; color: var(--mj-text-secondary); border-color: var(--mj-border-default); }
    button.needs-pill[aria-pressed="false"]:hover { background: var(--mj-bg-surface-hover); color: var(--mj-text-primary); }

    .home-keep-4 { min-height: 270px; }
    .home-keep-3 { min-height: 202px; }
    .home-keep-4:empty::before { content: 'Nothing scheduled.'; display: block; padding: var(--mj-space-3-5) var(--mj-space-4); color: var(--mj-text-muted); font-size: var(--mj-text-sm); }

    .cols:has(.home-main) { align-items: stretch; }
    .home-main { flex: 1; display: flex; flex-direction: column; }
    .home-main > .home-slot { flex: 1; }
    .cols:has(.home-main) > div:last-child > section:last-child { flex: 1; display: flex; flex-direction: column; }
    .cols:has(.home-main) > div:last-child > section:last-child > ul { flex: 1; }

    @container app (max-width: 719px) {
      .files-bar { display: grid; grid-template-columns: minmax(0, 1fr) auto; gap: var(--mj-space-2); align-items: center; }
      .files-bar > .toolbar-l, .files-bar > .toolbar-r { display: contents; }
      .files-bar #file-q { grid-column: 1; grid-row: 1; min-width: 0 !important; width: 100%; }
      .files-bar .new-menu { grid-column: 2; grid-row: 1; }
      .files-bar .new-menu > summary { width: 100%; justify-content: center; }
      .files-bar #file-folder-m { grid-column: 1; grid-row: 2; min-width: 0; width: 100%; }
      .files-bar #file-sort { grid-column: 2; grid-row: 2; }
      .files-bar .seg[aria-label="Who can see"] { grid-column: 1; grid-row: 3; justify-self: start; }
      .files-bar .file-count { grid-column: 2; grid-row: 3; justify-self: end; white-space: nowrap; }
      .files-bar .seg[aria-label="Layout"], .files-bar > .toolbar-r > [data-act="folder-new"] { display: none !important; }
    }

    .task-filters { display: contents; }
    .filt-trigger { display: inline-flex; align-items: center; justify-content: center; gap: var(--mj-space-1); min-height: 36px; padding: var(--mj-space-1-5) var(--mj-space-2-5); border: 1px solid var(--mj-border-default); border-radius: var(--mj-radius-md); background: var(--mj-bg-surface-sunken); color: var(--mj-text-primary); cursor: pointer; }
    .filt-trigger.is-on { background: color-mix(in srgb, var(--mj-brand-primary) 10%, var(--mj-bg-surface)); border-color: color-mix(in srgb, var(--mj-brand-primary) 30%, var(--mj-border-default)); color: var(--mj-brand-primary); }
    .filt-badge { display: inline-flex; align-items: center; justify-content: center; min-width: 20px; height: 20px; padding: 0 var(--mj-space-1-5); border-radius: var(--mj-radius-lg); background: var(--mj-brand-primary); color: var(--mj-brand-on-primary); font-size: var(--mj-text-xs); font-weight: 700; line-height: 1; }
    .filt-sheet { display: flex; flex-direction: column; gap: var(--mj-space-2-5); }
    .filt-field { display: flex; flex-direction: column; gap: var(--mj-space-1); }
    .filt-head { display: flex; align-items: center; justify-content: space-between; }
    .filt-lbl { font-size: var(--mj-text-xs); font-weight: 600; color: var(--mj-text-secondary); }
    .filt-field > .select { width: 100%; min-height: 40px; }
    @container app (max-width: 719px) {
      .toolbar:has(#task-q) { display: grid; grid-template-columns: minmax(0, 1fr) auto; gap: var(--mj-space-2); align-items: center; }
      .toolbar:has(#task-q) > .toolbar-l, .toolbar:has(#task-q) > .toolbar-r { display: contents; }
      .toolbar:has(#task-q) #task-q { grid-column: 1; grid-row: 1; min-width: 0 !important; width: 100%; }
      .task-filters { display: none; }
      .toolbar:has(#task-q) .seg { grid-column: 1 / -1; display: flex; }
      .toolbar:has(#task-q) .seg > .seg-btn { flex: 1; justify-content: center; }
    }

    @container app (max-width: 719px) {
      .phone-chat-filters:not(.open) { display: none !important; }
      .chat-bar { flex-wrap: nowrap; gap: var(--mj-space-1-5); }
      .chat-bar > .row:first-child { flex: 1; min-width: 0; flex-wrap: nowrap !important; }
      .chat-bar > .row:first-child > .chip { display: none; }
      .chat-bar > .row:last-child { flex: none; gap: var(--mj-space-1); }
      #chat-pick-m { flex: 1; min-width: 0; width: 100%; }
      .composer-card .aud-bar { flex-wrap: nowrap; padding-top: var(--mj-space-1-5); padding-bottom: var(--mj-space-1-5); }
      .composer-card .aud-bar > svg { flex: none; }
      .composer-card .aud-bar > span:first-of-type { min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
      .composer-inner { flex-direction: row; align-items: flex-end; }
      .composer-foot { flex: none; gap: var(--mj-space-1); }
      .composer-foot .btn > span { position: absolute; width: 1px; height: 1px; margin: -1px; padding: 0; overflow: hidden; clip-path: inset(50%); white-space: nowrap; border: 0; }
      .composer-foot .btn { padding-left: var(--mj-space-2); padding-right: var(--mj-space-2); }
    }

    .contact a > svg, .contact .c-short { display: none; }
    @container app (max-width: 719px) {
      .list > li:has(.contact) { flex-wrap: wrap; }
      .list > li:has(.contact) > .row-main { flex: 1 1 100%; align-items: flex-start; padding-top: var(--mj-space-3); padding-bottom: var(--mj-space-3); }
      .list > li:has(.contact) > .row-side { width: 100%; padding: 0 var(--mj-space-4) var(--mj-space-3) var(--mj-space-16); margin-top: -4px; }
      .list > li:has(.contact) > .row-main { position: relative; }
      .list > li:has(.contact) > .row-main > .chip { position: absolute; top: 12px; right: 16px; }
      .list > li:has(.contact) > .row-main:has(> .chip) .row-title { padding-right: 96px; }
      .list > li:has(.contact) > .row-side > .select { min-height: 36px; }
      .main-pane .contact { gap: var(--mj-space-2); margin-top: var(--mj-space-2); }
      .main-pane .contact a > svg { display: inline-block; flex: none; }
      .main-pane .contact .c-short { display: inline; }
      .main-pane .contact .c-full { display: none; }
      .main-pane .contact a, .main-pane .contact .link-btn { display: inline-flex; align-items: center; gap: var(--mj-space-1-5); min-height: 36px; padding: 0 var(--mj-space-3); border: 1px solid var(--mj-border-default); border-radius: var(--mj-radius-full); background: var(--mj-bg-surface); color: var(--mj-text-primary); font-size: var(--mj-text-xs); font-weight: 600; text-decoration: none; }
    }

    @container app (max-width: 719px) {
      .composer-ta { flex: 1; min-width: 0; height: 30px; min-height: 30px; max-height: 30px; line-height: 30px; padding: 0; overflow: hidden; white-space: nowrap; text-overflow: ellipsis; scrollbar-width: none; }
      .composer-ta::-webkit-scrollbar { display: none; }
      .composer-inner { align-items: center; }
    }

    @container app (max-width: 719px) {
      .msg-row:not(.ai-row) .msg-main { max-width: 88%; }
      .msg-meta { flex-wrap: wrap; align-items: baseline; column-gap: var(--mj-space-1-5) !important; row-gap: 0 !important; }
      .msg-meta > .fw7 { white-space: nowrap; }
      .msg-meta > .msg-when { white-space: nowrap; }
    }

    .nav-ic { position: relative; display: inline-flex; }
    .nav-cnt { position: absolute; top: -6px; left: 12px; min-width: 16px; height: 16px; padding: 0 var(--mj-space-1); border-radius: var(--mj-radius-full); background: var(--mj-brand-primary); color: var(--mj-brand-on-primary); font-size: var(--mj-text-xs); font-weight: 700; line-height: 16px; text-align: center; }
    @container app (max-width: 719px) {
      .home-tabs { display: none !important; }
    }

    .sp-sheet { display: flex; flex-direction: column; gap: var(--mj-space-2); }
    .sp-sheet .rail-item { min-height: 44px; }

    .pop-sheet .rail-head:first-child { display: none; }
    .pop-sheet .pop-item { min-height: 48px; align-items: center; }
    .pop-sheet .pop-item > svg { flex: none; }
    dialog.sheet .dlg-body:has(> .pop-sheet) { gap: 0; }

    .assistant-panel { overflow: hidden; }
    .assistant-panel > .assistant-body { min-height: 0; }
    /* Keep right-docked Space Assistant composer clear of Explorer's bottom-right floating chat bubble. */
    .assistant-panel > .ap-composer { padding-right: calc(var(--mj-space-3-5) + 64px) !important; }
    .assistant-ctrl[hidden] { display: none; }
    .assistant-panel > .assistant-ctrl { max-height: 45%; overflow-y: auto; }
    .ai-sum { display: flex; align-items: center; gap: var(--mj-space-2); width: 100%; min-height: 36px; padding: var(--mj-space-1-5) var(--mj-space-4); border-bottom: 1px solid var(--mj-border-subtle); background: var(--mj-bg-surface-card); font-size: var(--mj-text-xs); text-align: left; }
    button.ai-sum:hover { background: var(--mj-bg-surface-hover); }
    .ai-sum-k { color: var(--mj-text-muted); flex: none; }
    .ai-sum-v { flex: 1; min-width: 0; font-weight: 600; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
    .ai-sum-go { flex: none; color: var(--mj-text-link); font-weight: 600; }
    .ai-msg { display: flex; flex-direction: column; gap: var(--mj-space-1); }
    .ai-msg-who { display: flex; align-items: center; gap: var(--mj-space-2); }
    .ai-msg-text { font-size: var(--mj-text-sm); line-height: 1.55; overflow-wrap: anywhere; }
    .ai-msg.bot .ai-msg-text, .ai-msg.bot > ol, .ai-msg.bot > p, .ai-msg.bot > .row, .ai-msg.bot > details { margin-left: var(--mj-space-8); }
    .ai-msg.me { align-items: flex-end; }
    .ai-msg.me .ai-msg-text { max-width: 86%; padding: var(--mj-space-2) var(--mj-space-3); border-radius: var(--mj-radius-lg) var(--mj-radius-lg) var(--mj-radius-sm) var(--mj-radius-lg); background: var(--mjc-bg-selected); }

    .form-field[hidden], .aud-note[hidden] { display: none; }

    /* Responsive container queries */
    @container app (max-width: 1060px) {
      .cols, .cols.even, .grid-board { grid-template-columns: minmax(0, 1fr); }
      .scope-panel { position: absolute; top: 0; right: 0; bottom: 0; z-index: 12; box-shadow: var(--mj-shadow-lg); }
    }
    @container app (max-width: 719px) {
      .hide-narrow { display: none !important; }
      .ctx-rail, .tabs:not(.home-tabs), .assistant-panel { display: none !important; }
      .phone-nav { display: grid; }
      .shell-top { padding: 0 var(--mj-space-3); height: 48px; }
      .space-strip { padding: var(--mj-space-2) var(--mj-space-3); }
      .space-strip-top { margin-bottom: 0; }
      .main-pane { padding: var(--mj-space-3-5) var(--mj-space-3) var(--mj-space-6); }
      .chat-bar { padding: var(--mj-space-2) var(--mj-space-3); }
      .chat-feed { padding: var(--mj-space-3); }
      .composer-wrap { padding: var(--mj-space-2) var(--mj-space-3) var(--mj-space-2-5); }
      .banner { padding: var(--mj-space-2) var(--mj-space-3); }
      .stat-strip { display: flex; overflow-x: auto; gap: var(--mj-space-1-5); padding-bottom: var(--mj-space-0-5); scrollbar-width: none; }
      .stat-strip::-webkit-scrollbar { display: none; }
      .stat-tile { flex: none; flex-direction: row; align-items: center; gap: var(--mj-space-1-5); padding: var(--mj-space-1-5) var(--mj-space-3); border-radius: var(--mj-radius-full); }
      .stat-num { font-size: var(--mj-text-sm); }
      .stat-lbl { font-size: var(--mj-text-xs); white-space: nowrap; }
      table.mjc-table thead { display: none; }
    }
    @container app (min-width: 720px) { .show-narrow { display: none !important; } }
}
@keyframes drawer-in { from { transform: translateX(36px); opacity: 0.7; } to { transform: none; opacity: 1; } }
@keyframes sheet-up { from { transform: translateY(100%); } to { transform: none; } }
`;
