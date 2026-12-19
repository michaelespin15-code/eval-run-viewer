import type { CaseComparison, CaseRuns, CaseSpec, FilterName } from './types'

export interface CaseText {
  id: string
  turns: string[]
}

export function specLookup(specs: CaseSpec[]): Map<string, CaseSpec> {
  return new Map(specs.map((spec) => [spec.id, spec]))
}

export function matchesSearch(item: CaseText, search: string): boolean {
  const words = search.toLowerCase().split(/\s+/).filter((word) => word !== '')
  if (words.length === 0) return true
  const haystack = `${item.id} ${item.turns.join(' ')}`.toLowerCase()
  return words.every((word) => haystack.includes(word))
}

function anyFailure(...sides: CaseRuns[]): boolean {
  return sides.some((side) => side.runs.some((run) => !run.counted))
}

export function keepShared(item: CaseComparison, filter: FilterName): boolean {
  if (filter === 'changed') return item.label !== 'same'
  if (filter === 'failing') return anyFailure(item.a, item.b)
  return true
}

// A case in only one run has no change to show, so "changed" hides it.
export function keepSingle(item: CaseRuns, filter: FilterName): boolean {
  if (filter === 'changed') return false
  if (filter === 'failing') return anyFailure(item)
  return true
}
