import type { CaseComparison, CaseRuns, ChangedParts, ChangeLabel, Comparison, EvalRun, GroupRow, RepeatRun, Tally } from './types'

export function tallyOf(runs: RepeatRun[]): Tally {
  return {
    passed: runs.filter((run) => run.counted).length,
    total: runs.length,
    notFinished: runs.filter((run) => run.status !== 'finished').length,
  }
}

export function addTallies(parts: Tally[]): Tally {
  return parts.reduce(
    (sum, part) => ({
      passed: sum.passed + part.passed,
      total: sum.total + part.total,
      notFinished: sum.notFinished + part.notFinished,
    }),
    { passed: 0, total: 0, notFinished: 0 },
  )
}

export function tallyOfCases(cases: CaseRuns[]): Tally {
  return addTallies(cases.map((item) => tallyOf(item.runs)))
}

// With 3 repeats of a case, a move of one run is inside what chance can do.
// Both sides may have a different number of repeats, so the test is on the
// pass rate: a move of at most one run of the larger side is "one run apart".
export function labelChange(a: Tally, b: Tally): ChangeLabel {
  const rateA = a.passed / a.total
  const rateB = b.passed / b.total
  const gap = rateB - rateA
  if (Math.abs(gap) < 1e-9) return 'same'
  if (Math.abs(gap) <= 1 / Math.max(a.total, b.total) + 1e-9) return 'one run apart'
  return gap > 0 ? 'better' : 'worse'
}

const LABEL_ORDER: ChangeLabel[] = ['worse', 'better', 'one run apart', 'same']

function compareCase(a: CaseRuns, b: CaseRuns): CaseComparison {
  const tallyA = tallyOf(a.runs)
  const tallyB = tallyOf(b.runs)
  return { id: a.id, group: a.group, a, b, tallyA, tallyB, label: labelChange(tallyA, tallyB) }
}

function byChangeThenName(x: CaseComparison, y: CaseComparison): number {
  const order = LABEL_ORDER.indexOf(x.label) - LABEL_ORDER.indexOf(y.label)
  if (order !== 0) return order
  const size = Math.abs(y.tallyB.passed / y.tallyB.total - y.tallyA.passed / y.tallyA.total) -
    Math.abs(x.tallyB.passed / x.tallyB.total - x.tallyA.passed / x.tallyA.total)
  if (Math.abs(size) > 1e-9) return size
  return x.id.localeCompare(y.id)
}

function groupRows(shared: CaseComparison[]): GroupRow[] {
  const names = [...new Set(shared.map((item) => item.group))].sort()
  return names.map((group) => {
    const inGroup = shared.filter((item) => item.group === group)
    return {
      group,
      cases: inGroup.length,
      a: addTallies(inGroup.map((item) => item.tallyA)),
      b: addTallies(inGroup.map((item) => item.tallyB)),
    }
  })
}

// Which parts (prompt, rules, cases, graders and so on) differ between two runs.
export function changedParts(runA: EvalRun, runB: EvalRun): ChangedParts {
  const a = runA.fingerprint
  const b = runB.fingerprint
  if (!a || !b) return null
  return [...new Set([...Object.keys(a), ...Object.keys(b)])].filter((name) => a[name] !== b[name])
}

export function compareRuns(runA: EvalRun, runB: EvalRun): Comparison {
  const inB = new Map(runB.cases.map((item) => [item.id, item]))
  const inA = new Map(runA.cases.map((item) => [item.id, item]))
  const shared: CaseComparison[] = []
  for (const caseA of runA.cases) {
    const caseB = inB.get(caseA.id)
    if (caseB) shared.push(compareCase(caseA, caseB))
  }
  shared.sort(byChangeThenName)
  const changes: Record<ChangeLabel, number> = { better: 0, worse: 0, 'one run apart': 0, same: 0 }
  for (const item of shared) changes[item.label] += 1
  return {
    shared,
    onlyA: runA.cases.filter((item) => !inB.has(item.id)),
    onlyB: runB.cases.filter((item) => !inA.has(item.id)),
    overallA: addTallies(shared.map((item) => item.tallyA)),
    overallB: addTallies(shared.map((item) => item.tallyB)),
    groups: groupRows(shared),
    changes,
  }
}
