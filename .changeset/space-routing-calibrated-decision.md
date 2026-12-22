---
"@mj-biz-apps/collaboration-core-entities-server": patch
---

Server-side space chat routing asks MJ's `Calibrated Decision` prompt when the host has it, so it keeps using a model with a routing calibration after MJ makes an uncalibrated model the first one on `Default Decision`. Release this before any host takes that MJ release, or space chat stops routing unmentioned messages on hosts with a Google credential.
