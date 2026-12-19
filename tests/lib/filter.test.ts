import { compareRuns } from '../../src/lib/compare'
import { keepShared, keepSingle, matchesSearch, specLookup } from '../../src/lib/filter'
import { realRun, realSpecs, runOf } from '../helpers'

describe('search', () => {
  it('matches the case name', () => {
    expect(matchesSearch({ id: 'book_after_two_pm', turns: [] }, 'two_pm')).toBe(true)
    expect(matchesSearch({ id: 'book_after_two_pm', turns: [] }, 'privacy')).toBe(false)
  })

  it('matches words the caller says, ignoring case, and needs every word', () => {
    const item = { id: 'x', turns: ['Hi, I need a Cleaning on Tuesday'] }
    expect(matchesSearch(item, 'cleaning tuesday')).toBe(true)
    expect(matchesSearch(item, 'cleaning friday')).toBe(false)
  })

  it('shows everything for an empty search', () => {
    expect(matchesSearch({ id: 'x', turns: [] }, '   ')).toBe(true)
  })

  it('finds real cases by caller words', () => {
    const specs = realSpecs()
    const hits = specs.filter((spec) => matchesSearch(spec, 'insurance'))
    expect(hits.length).toBeGreaterThan(0)
    expect(specLookup(specs).get(hits[0]?.id ?? '')).toBeDefined()
  })
})

describe('the filter', () => {
  const comparison = compareRuns(realRun('before-fixes'), realRun('after-fixes'))

  it('changed keeps better, worse and one run apart, and hides cases in one run only', () => {
    expect(comparison.shared.filter((item) => keepShared(item, 'changed'))).toHaveLength(3)
    expect(comparison.onlyB.some((item) => keepSingle(item, 'changed'))).toBe(false)
  })

  it('failing keeps a case where any repeat in either run did not pass', () => {
    const ids = comparison.shared.filter((item) => keepShared(item, 'failing')).map((item) => item.id)
    expect(ids.sort()).toEqual(['book_consult_new_person', 'book_existing_filling_friday', 'rule_double_booking'])
  })

  it('failing counts a crashed repeat as not passing', () => {
    const run = runOf({ x: [true, true, true] })
    const first = run.cases[0]
    if (!first) throw new Error('missing')
    const second = runOf({ x: [true, true, true] })
    const second0 = second.cases[0]
    if (!second0) throw new Error('missing')
    second0.runs = second0.runs.map((item) => ({ ...item, status: 'crashed', counted: false }))
    const shared = compareRuns(run, second).shared[0]
    expect(shared && keepShared(shared, 'failing')).toBe(true)
  })
})
