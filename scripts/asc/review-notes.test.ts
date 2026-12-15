import { describe, expect, it } from 'vitest'
import { hasReviewNotes, reviewNotes } from './review-notes'

describe('App Review disclosure gate', () => {
  it('accepts additional instructions and normalizes Windows line endings', () => {
    expect(hasReviewNotes(`More steps\n${reviewNotes.replaceAll('\n', '\r\n')}\nEnd`)).toBe(true)
  })

  it('blocks absent, incomplete and outdated notes', () => {
    expect(hasReviewNotes(null)).toBe(false)
    expect(hasReviewNotes(undefined)).toBe(false)
    expect(hasReviewNotes(reviewNotes.split('Live updates disclosure')[0])).toBe(false)
    expect(hasReviewNotes(reviewNotes.replace('Tap to scan', 'Scan Entrance'))).toBe(false)
  })
})
