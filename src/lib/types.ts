export type CheckState = 'pass' | 'fail' | 'not-checked' | 'unclear'

export interface CheckEntry {
  name: string
  state: CheckState
  // What the file said when it was neither true, false nor null.
  rawText: string
  // The grader's sentence about why this check failed, if the file has one.
  detail: string
}

export interface RepeatRun {
  repeat: number
  status: string
  passedFlag: boolean
  // True only when the file says passed AND the run finished.
  counted: boolean
  checks: CheckEntry[]
  replies: string[]
  toolCalls: string[]
  seconds: number | null
  costUsd: number | null
  judgeReason: string
}

export interface CaseRuns {
  id: string
  group: string
  runs: RepeatRun[]
}

export interface EvalRun {
  runAt: string
  model: string
  partial: boolean
  cases: CaseRuns[]
  // The totals the file wrote about itself, when it has them.
  statedTotal: { runs: number; passes: number } | null
}

export interface CaseSpec {
  id: string
  group: string
  turns: string[]
  why: string
}

export interface RunListing {
  id: string
  label: string
  file: string
  note: string
}

export interface DataIndex {
  source: { repo: string; branch: string; commit: string }
  casesFile: string
  defaultA: string
  defaultB: string
  runs: RunListing[]
}

export type Parsed<T> = { ok: true; value: T } | { ok: false; error: string }

export interface Tally {
  passed: number
  total: number
  notFinished: number
}

export type ChangeLabel = 'better' | 'worse' | 'one run apart' | 'same'

export interface CaseComparison {
  id: string
  group: string
  a: CaseRuns
  b: CaseRuns
  tallyA: Tally
  tallyB: Tally
  label: ChangeLabel
}

export interface GroupRow {
  group: string
  cases: number
  a: Tally
  b: Tally
}

export interface Comparison {
  shared: CaseComparison[]
  onlyA: CaseRuns[]
  onlyB: CaseRuns[]
  overallA: Tally
  overallB: Tally
  groups: GroupRow[]
  changes: Record<ChangeLabel, number>
}

export type FilterName = 'all' | 'changed' | 'failing'

export interface ViewState {
  a: string
  b: string
  caseId: string | null
  repeat: number
}
