import { ChangeDetectionStrategy, Component, ViewEncapsulation } from '@angular/core';
import { COLLAB_UI_TOKENS_CSS } from './tokens';
import { COLLAB_UI_CSS } from './ui-styles';
import { COLLAB_UI_EXTRA_CSS } from './ui-styles-extra';

/**
 * Puts the Collaboration stylesheet on the page once. A surface renders this next to its `.mjc-ui` root; every widget
 * inside then takes its look from the shared rules instead of carrying a copy.
 */
@Component({
    selector: 'mjc-ui-styles',
    standalone: true,
    template: '',
    styles: [COLLAB_UI_TOKENS_CSS, COLLAB_UI_CSS, COLLAB_UI_EXTRA_CSS, ':where(mjc-ui-styles) { display: none; }'],
    encapsulation: ViewEncapsulation.None,
    changeDetection: ChangeDetectionStrategy.OnPush,
})
export class CollabUiStylesComponent {}
