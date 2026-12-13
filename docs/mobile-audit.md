# Mobile audit

Script: `node scripts/mobile/audit-mobile.mjs <url>`. The planned final full run **did not finish**: the machine ran low on memory and the run was stopped. The results below come from earlier, partial runs.

| Run | Devices | Theme | Result |
| :--- | :--- | :--- | :--- |
| Layout, 32 routes | iPhone 15, 360x640, landscape, iPad mini | Classic light | Horizontal overflow 0. Text under 12px on overview (chart) and process (badge). Small targets on profile, admin users, patient status. FAB over content on client detail. |
| Layout, after those fixes, 7-screen subsets | iPhone 15 | Classic light | Client detail and the invoice and claim drawers: clean, except one "FAB covers content" flag on the claim detail overlay, not investigated. |
| Shell behaviour (13 checks) | iPhone 15 | Classic light | 13/13: sheets open, close on Back and ESC, navigation, offline banner, deep-link back. |
| Screenshots, not analysed by the script | iPhone 15 | Classic light, Volt dark | Sample reviewed by eye. |

## Accessibility pass (iPhone 15, axe)
| Stage | Classic light | Volt dark |
| :--- | :--- | :--- |
| Before this pass | 35 of 38 screens with violations | 22 of 38 |
| After the first round of fixes | 7 of 34 loaded (4 overlays did not load: the computer suspended) | run stopped, low memory |
| After the second round | **not re-run** | **not re-run** |

Both "before" runs also had horizontal overflow 0, text under 12px 0 and shell checks 13/13. In the run after the first round the shell check timed out on a click, in the same run as the suspend errors; it has not been repeated, so treat it as open.

The second round targeted the seven remaining screens (unnamed icon buttons, chart sector names, stage tick size, patient portal target height). The small grey label on Automation may still fail contrast. Desktop at 1440x900 was compared again afterwards (25 routes, no real differences); 1920x1080 and overlays were not.

## Not verified
- **Accessibility after the second round of fixes**, and dark mode after either round.
- iPhone SE, 430x932 and Pixel 7.
- Crystal dark, Cobalt light, Midnight dark; the other presets.
- Keyboard behaviour, drag-to-dismiss, edge swipe, pull-to-refresh (not built).
- Lighthouse, LCP/CLS/INP.

## Desktop
Pixel comparison against `main` at 1440x900 and 1920x1080, Classic light, frozen clock: 25 routes and 7 overlays (the overlays at 1440x900 only). This is not every route or overlay. The remaining differences (27px on overview, 32px on patient status, under 210px on the new-claim overlay) are rendering noise of the same size as between two runs of one build.

## Gates
| Check | Before | After |
| :--- | :--- | :--- |
| Build | pass | pass |
| Type errors | 18 | 18, the same |
| Tests | 278 pass, 22 fail | 283 pass, 22 fail |
| check:theme, check:theme-distinct, check:colors | pass | pass |
| Main chunk (gzip) | 428.80 kB | 429.92 kB (+0.26%); CSS 116.22 to 118.00 kB |
| Off-theme audit | not run | not run |

## Real-device checklist
- iOS Safari and installed to home screen: install instructions in the account sheet; icon and title; safe areas with notch and home indicator; edge-swipe back when installed.
- Android Chrome and installed: install prompt; system Back closes sheets before leaving a page; shortcuts.
- Rotate on a list, a client record and a drawer.
- Keyboard: invoice, claim and client forms; the tab bar hides and the footer buttons stay reachable.
- Aeroplane mode shows the offline banner. There is no service worker, so the app does not load offline.
- The website chat widget from `widget.mantraassist.com` does not cover the tab bar or the floating button.
- Overview, clients, calls, appointments, chats, invoices, claims, settings; then switch to Crystal and Volt.

## Follow-ups
- Blur sensitive screens when the app is backgrounded (out of scope for this run).
- Invoice "Overdue count" uses a hard-coded near-black, invisible in dark themes (already on `main`).
