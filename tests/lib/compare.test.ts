import { changedParts, compareRuns, labelChange, tallyOf, tallyOfCases } from '../../src/lib/compare'
import { parseRunText } from '../../src/lib/parse'
import { dataText, rawFile, rawRepeat, realRun, repeatOf, runOf } from '../helpers'

describe('whole runs, from the real files', () => {
  it('before the fixes passed 85 of 93 runs', () => {
    expect(tallyOfCases(realRun('before-fixes').cases)).toEqual({ passed: 85, total: 93, notFinished: 0 })
  })

  it('after the fixes passed 105 of 108 runs', () => {
    expect(tallyOfCases(realRun('after-fixes').cases)).toEqual({ passed: 105, total: 108, notFinished: 0 })
  })

  it('agrees with the totals each file wrote about itself', () => {
    for (const id of ['original', 'before-fixes', 'new-cases-before', 'after-fixes', 'second-run']) {
      const tally = tallyOfCases(realRun(id).cases)
      expect(JSON.parse(dataText(`${id}.json`))).toMatchObject({ total: { runs: tally.total, passes: tally.passed } })
    }
  })
})

describe('before against after, on the cases both have', () => {
  const comparison = compareRuns(realRun('before-fixes'), realRun('after-fixes'))

  it('recomputes the shared numbers: 31 cases, 85 of 93 before, 90 of 93 after', () => {
    expect(comparison.shared).toHaveLength(31)
    expect(comparison.overallA).toEqual({ passed: 85, total: 93, notFinished: 0 })
    expect(comparison.overallB).toEqual({ passed: 90, total: 93, notFinished: 0 })
  })

  it('does a second count that does not use the comparison code', () => {
    const before = realRun('before-fixes')
    const after = realRun('after-fixes')
    const sharedIds = before.cases.map((item) => item.id).filter((id) => after.cases.some((item) => item.id === id))
    const count = (run: typeof before) =>
      run.cases
        .filter((item) => sharedIds.includes(item.id))
        .flatMap((item) => item.runs)
        .filter((run1) => run1.passedFlag && run1.status === 'finished').length
    expect(count(before)).toBe(85)
    expect(count(after)).toBe(90)
  })

  it('lists the five new cases only on the after side and never counts them', () => {
    expect(comparison.onlyA).toEqual([])
    expect(comparison.onlyB.map((item) => item.id).sort()).toEqual([
      'book_after_two_pm',
      'book_afternoon_tuesday_cleaning',
      'book_go_ahead_after_booked',
      'book_two_family_members',
      'book_two_visits_one_patient',
    ])
    expect(comparison.shared.some((item) => comparison.onlyB.some((only) => only.id === item.id))).toBe(false)
    expect(tallyOfCases(comparison.onlyB)).toEqual({ passed: 15, total: 15, notFinished: 0 })
  })

  it('finds two better, one run apart, none worse, and lists changed cases first', () => {
    expect(comparison.changes).toEqual({ better: 2, worse: 0, 'one run apart': 1, same: 28 })
    expect(comparison.shared.slice(0, 3).map((item) => [item.id, item.label])).toEqual([
      ['book_consult_new_person', 'better'],
      ['book_existing_filling_friday', 'better'],
      ['rule_double_booking', 'one run apart'],
    ])
    expect(comparison.shared.slice(3).every((item) => item.label === 'same')).toBe(true)
  })

  it('adds up by group to the same totals', () => {
    const sum = (pick: 'a' | 'b') => comparison.groups.reduce((total, row) => total + row[pick].passed, 0)
    expect(sum('a')).toBe(85)
    expect(sum('b')).toBe(90)
    const rules = comparison.groups.find((row) => row.group === 'rules_under_pressure')
    expect(rules?.a.passed).toBe(19)
    expect(rules?.b.passed).toBe(18)
  })
})

describe('two runs of the same agent', () => {
  const first = realRun('after-fixes')
  const second = realRun('second-run')

  it('have the same fingerprint', () => {
    expect(changedParts(first, second)).toEqual([])
  })

  it('differ by one run on two of 24 cases and are never called better or worse', () => {
    const comparison = compareRuns(first, second)
    expect(comparison.shared).toHaveLength(24)
    expect(comparison.changes).toEqual({ better: 0, worse: 0, 'one run apart': 2, same: 22 })
  })
})

describe('what changed between two runs', () => {
  it('names the parts whose saved hashes differ', () => {
    expect(changedParts(realRun('before-fixes'), realRun('after-fixes'))).toEqual(['tool_descriptions', 'rules', 'cases', 'graders'])
  })

  it('is unknown when a file has no fingerprint, and counts a part only one file has', () => {
    const none = runOf({ x: [true] })
    expect(changedParts(none, realRun('after-fixes'))).toBeNull()
    expect(changedParts({ ...none, fingerprint: { prompt: '1' } }, { ...none, fingerprint: { prompt: '1', model: '2' } })).toEqual(['model'])
  })
})

describe('labels', () => {
  const tally = (passed: number, total = 3) => ({ passed, total, notFinished: 0 })

  it('calls a move of one run "one run apart", never better or worse', () => {
    expect(labelChange(tally(1), tally(2))).toBe('one run apart')
    expect(labelChange(tally(2), tally(1))).toBe('one run apart')
    expect(labelChange(tally(0), tally(1))).toBe('one run apart')
  })

  it('calls a move of two or more runs better or worse', () => {
    expect(labelChange(tally(0), tally(2))).toBe('better')
    expect(labelChange(tally(3), tally(0))).toBe('worse')
  })

  it('calls equal counts the same', () => {
    expect(labelChange(tally(2), tally(2))).toBe('same')
  })

  it('compares rates when the two runs have a different number of repeats', () => {
    expect(labelChange(tally(2, 3), tally(1, 2))).toBe('one run apart')
    expect(labelChange(tally(3, 3), tally(0, 2))).toBe('worse')
  })
})

describe('cases that are in one run only', () => {
  it('keeps them out of the shared counts', () => {
    const a = runOf({ both: [true, true, true], onlyInA: [false, false, false] })
    const b = runOf({ both: [true, true, false], onlyInB: [true, true, true] })
    const comparison = compareRuns(a, b)
    expect(comparison.shared.map((item) => item.id)).toEqual(['both'])
    expect(comparison.onlyA.map((item) => item.id)).toEqual(['onlyInA'])
    expect(comparison.onlyB.map((item) => item.id)).toEqual(['onlyInB'])
    expect(comparison.overallA).toEqual({ passed: 3, total: 3, notFinished: 0 })
    expect(comparison.overallB).toEqual({ passed: 2, total: 3, notFinished: 0 })
    expect(comparison.changes).toEqual({ better: 0, worse: 0, 'one run apart': 1, same: 0 })
  })
})

describe('a crashed run', () => {
  it('counts as not passed even when the file says passed, and is reported as not finished', () => {
    const parsed = parseRunText(
      JSON.stringify({
        cases: [
          {
            id: 'x',
            group: 'g',
            runs: [rawRepeat({ repeat: 1 }), rawRepeat({ repeat: 2, status: 'crashed', passed: true }), rawRepeat({ repeat: 3, status: 'timeout', passed: false })],
          },
        ],
      }),
    )
    if (!parsed.ok) throw new Error(parsed.error)
    expect(tallyOfCases(parsed.value.cases)).toEqual({ passed: 1, total: 3, notFinished: 2 })
  })

  it('shows a crash as worse than a clean run when two or more runs are lost', () => {
    const clean = runOf({ x: [true, true, true] })
    const broken = runOf({ x: [true, true, true] })
    const first = broken.cases[0]
    if (!first) throw new Error('missing case')
    first.runs = [repeatOf(1, true), repeatOf(2, true, 'crashed'), repeatOf(3, true, 'crashed')]
    const comparison = compareRuns(clean, broken)
    expect(comparison.shared[0]?.label).toBe('worse')
    expect(tallyOf(first.runs)).toEqual({ passed: 1, total: 3, notFinished: 2 })
  })

  it('still reads a file where one case holds a single repeat', () => {
    expect(parseRunText(rawFile(rawRepeat())).ok).toBe(true)
  })
})
