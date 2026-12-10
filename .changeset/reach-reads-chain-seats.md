---
"@mj-biz-apps/collaboration-core-entities-server": patch
---

`loadReach` (the space-configuration read and the grant operations) reads only the caller's seats on the space's chain. It read every active seat the caller held and refused once that came back as a full page of 2,000, so a staff member seated on thousands of application spaces got "Configuration refused" on every space and saw no tab rules.
