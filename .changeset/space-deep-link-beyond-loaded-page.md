---
"@mj-biz-apps/collaboration-ng": patch
---

A `?view=space&space=<id>` link opens the space it names even when that space is not in the first 100 the section loads: the space, and the parents it lacks that the person can see, are read by id (as the person, so their row filter decides) and added to the list. Before, the link silently opened another space. The list itself now loads in a fixed order (name, then id, the order Home uses), so the same page loads every time.
