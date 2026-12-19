import type { ViewState } from './types'

export function formatHash(state: ViewState): string {
  const parts = new URLSearchParams()
  parts.set('a', state.a)
  parts.set('b', state.b)
  if (state.caseId !== null) {
    parts.set('case', state.caseId)
    parts.set('repeat', String(state.repeat))
  }
  return `#${parts.toString()}`
}

function wholeNumber(text: string | null): number | null {
  if (text === null || !/^\d{1,3}$/.test(text)) return null
  const value = Number(text)
  return value >= 1 ? value : null
}

// Anything missing or garbled falls back to the defaults, so a damaged link
// still opens the page.
export function parseHash(hash: string, defaults: { a: string; b: string }): ViewState {
  const parts = new URLSearchParams(hash.startsWith('#') ? hash.slice(1) : hash)
  const caseId = parts.get('case')
  return {
    a: parts.get('a') ?? defaults.a,
    b: parts.get('b') ?? defaults.b,
    caseId: caseId === null || caseId === '' ? null : caseId,
    repeat: wholeNumber(parts.get('repeat')) ?? 1,
  }
}
