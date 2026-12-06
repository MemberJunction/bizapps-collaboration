---
'@mj-biz-apps/collaboration-ng-widgets': patch
'@mj-biz-apps/collaboration-ng': patch
---

Call the space type UI driver's `AfterSpaceOpened` hook once each time a space opens. `AfterSpaceOpened` may now return a promise, and its event carries the `SpaceUIContext`. When the promise resolves, the space's header chips, header actions and tabs are rebuilt (OnPush-safe). A hook that throws or rejects is logged and leaves the default header, and a hook that resolves after the person has left the space is ignored.
