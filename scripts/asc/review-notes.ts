export const reviewNotes = `No account is needed to scan tickets.
1. On the first screen tap "Try with sample data".
2. Type TCK-1001 in the "Ticket code, email or name" field and press the arrow: Accepted.
3. Type TCK-1001 again: Already scanned. TCK-1003: Not paid.
4. "Tap to scan" opens the camera scanner for QR tickets. A sample ticket QR encodes TCK-1002.
5. The Devices tab hosts a sync room and shows an invite QR for a second device.
Microphone and location are never requested; the camera library references those APIs.`

export function hasReviewNotes(notes?: string | null) {
  if (!notes || /live[ -]?updates?|capacitor.updater|over.the.air/i.test(notes)) return false
  return notes.replaceAll('\r\n', '\n').includes(reviewNotes)
}
