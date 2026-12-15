export const reviewNotes = `No account is needed to scan tickets.
1. On the first screen tap "Try with sample data".
2. Type TCK-1001 in the "Ticket code, email or name" field and press the arrow: Accepted.
3. Type TCK-1001 again: Already scanned. TCK-1003: Not paid.
4. "Tap to scan" opens the camera scanner for QR tickets. A sample ticket QR encodes TCK-1002.
5. The Devices tab hosts a sync room and shows an invite QR for a second device.
Microphone and location are never requested; the camera library references those APIs.

Live updates disclosure (Capgo):
Simple Fest is built with Capacitor and uses Capgo (capgo.app), a live update service, so we can ship bug fixes quickly between App Store releases. Live updates only replace the app's web layer (HTML, CSS and JavaScript run by WKWebView). They never download or run native code, never change the app's primary purpose, and never add features or permissions that were not reviewed. Any change to native code, permissions or the app's purpose ships as a new build through App Review. The app states this to users under "Live updates" at the bottom of the Event tab (after "Try with sample data", tap Event and scroll down). This follows section 3.3.1(B) of the Apple Developer Program License Agreement and App Review Guidelines 2.5.2 and 2.5.19.`

export function hasReviewNotes(notes?: string | null) {
  return notes?.replaceAll('\r\n', '\n').includes(reviewNotes) ?? false
}
