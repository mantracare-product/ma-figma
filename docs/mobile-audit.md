# Mobile audit

Script: `node scripts/mobile/audit-mobile.mjs <url>`. The planned final full run **did not finish**: the machine ran low on memory and the run was stopped. The results below come from earlier, partial runs.

| Run | Devices | Theme | Result |
| :--- | :--- | :--- | :--- |
| Layout, 32 routes | iPhone 15, 360x640, landscape, iPad mini | Classic light | Horizontal overflow 0. Text under 12px on overview (chart) and process (badge). Small targets on profile, admin users, patient status. FAB over content on client detail. |
| Layout, after those fixes, 7-screen subsets | iPhone 15 | Classic light | Client detail and the invoice and claim drawers: clean, except one "FAB covers content" flag on the claim detail overlay, not investigated. |
| Shell behaviour (13 checks) | iPhone 15 | Classic light | 13/13: sheets open, close on Back and ESC, navigation, offline banner, deep-link back. |
| Screenshots, not analysed by the script | iPhone 15 | Classic light, Volt dark | Sample reviewed by eye. |

## Not verified
- **Accessibility (axe) after the fixes.** The last axe run still reported violations on 28 of 32 screens (colour contrast, unlabelled selects and buttons, target size, scrollable regions). Contrast, some labels and target sizes were changed afterwards and not re-measured; several selects and buttons are known to be still unlabelled.
- The final chart-text and 44px-input fixes on overview, process, profile, admin users and patient status.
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
