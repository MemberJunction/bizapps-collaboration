/**
 * jsdom has neither the native `<dialog>` modal methods nor the popover API. The shared dialog shell (`mjc-dlg`) calls
 * `showModal()` / `close()`, and the switcher and chat popovers call `showPopover()` / `hidePopover()`. This stands in
 * for them the way a browser behaves: `open` is set and cleared, and closing fires the `close` (dialog) or `toggle`
 * (popover) event the components listen for. Call it once in a `beforeAll`.
 */
export function installBrowserStandIns(): void {
  Object.defineProperty(HTMLDialogElement.prototype, 'showModal', {
    configurable: true,
    value(this: HTMLDialogElement) {
      this.setAttribute('open', '');
    },
  });
  Object.defineProperty(HTMLDialogElement.prototype, 'close', {
    configurable: true,
    value(this: HTMLDialogElement) {
      if (!this.hasAttribute('open')) return;
      this.removeAttribute('open');
      this.dispatchEvent(new Event('close'));
    },
  });
  Object.defineProperty(HTMLElement.prototype, 'showPopover', {
    configurable: true,
    value(this: HTMLElement) {
      this.setAttribute('data-popover-open', '');
    },
  });
  Object.defineProperty(HTMLElement.prototype, 'hidePopover', {
    configurable: true,
    value(this: HTMLElement) {
      if (!this.hasAttribute('data-popover-open')) return;
      this.removeAttribute('data-popover-open');
      this.dispatchEvent(Object.assign(new Event('toggle'), { newState: 'closed' }));
    },
  });
}
