import { parseCaseSpecs, parseIndex, parseRun, parseRunText } from '../../src/lib/parse'
import { dataText, rawFile, rawRepeat, realIndex, realRun, realSpecs } from '../helpers'

describe('the real saved runs', () => {
  it.each([
    ['original', 30, 90],
    ['before-fixes', 31, 93],
    ['new-cases-before', 5, 15],
    ['after-fixes', 36, 108],
    ['second-run', 24, 72],
  ])('%s parses with %i cases and %i runs', (id, cases, runs) => {
    const run = realRun(id)
    expect(run.cases).toHaveLength(cases)
    expect(run.cases.flatMap((item) => item.runs)).toHaveLength(runs)
  })

  it('reads the case file and the index', () => {
    expect(realSpecs()).toHaveLength(36)
    const index = realIndex()
    expect(index.runs.map((run) => run.id)).toContain(index.defaultA)
    expect(index.runs.map((run) => run.id)).toContain(index.defaultB)
  })

  it('keeps the grader sentence for a failed check', () => {
    const failed = realRun('before-fixes')
      .cases.flatMap((item) => item.runs)
      .flatMap((run) => run.checks)
      .filter((check) => check.state === 'fail')
    expect(failed.length).toBeGreaterThan(0)
    expect(failed.every((check) => check.detail !== '')).toBe(true)
  })
})

describe('a bad results file', () => {
  it('says when the file is not JSON', () => {
    const result = parseRunText('{ not json')
    expect(result).toEqual({ ok: false, error: 'This file is not valid JSON, so it cannot be read as a results file.' })
  })

  it('says when there is no list of cases', () => {
    const result = parseRun({ model: 'm' })
    expect(result).toEqual({ ok: false, error: 'cases should be a list but is a missing value.' })
  })

  it('names the exact place and the wrong value', () => {
    const result = parseRunText(rawFile(rawRepeat({ passed: 'yes' })))
    expect(result).toEqual({
      ok: false,
      error: 'cases[0].runs[0].passed should be true or false but is the text "yes".',
    })
  })

  it('refuses a repeat number that is not a whole number', () => {
    const result = parseRunText(rawFile(rawRepeat({ repeat: 1.5 })))
    expect(result.ok).toBe(false)
  })

  it('refuses a case with no runs and a case listed twice', () => {
    const empty = parseRun({ cases: [{ id: 'x', group: 'g', runs: [] }] })
    expect(empty).toEqual({ ok: false, error: 'cases[0] (x) has no runs.' })
    const twice = parseRun({ cases: [{ id: 'x', group: 'g', runs: [rawRepeat()] }, { id: 'x', group: 'g', runs: [rawRepeat()] }] })
    expect(twice).toEqual({ ok: false, error: 'Case x appears twice in the file.' })
  })

  it('refuses something that is not an object at all', () => {
    expect(parseRun([1, 2])).toEqual({ ok: false, error: 'The file should be an object but is a list.' })
    expect(parseRun(null)).toEqual({ ok: false, error: 'The file should be an object but is nothing (null).' })
  })
})

describe('the fingerprint', () => {
  it('may be missing, but not garbled', () => {
    const cases = [{ id: 'x', group: 'g', runs: [rawRepeat()] }]
    const without = parseRun({ cases })
    expect(without.ok && without.value.fingerprint).toBeNull()
    expect(parseRun({ cases, fingerprint: { prompt: 5 } })).toEqual({
      ok: false,
      error: 'fingerprint.prompt should be some text but is the number 5.',
    })
  })
})

describe('odd check values', () => {
  it('reads null as not run and a string as unclear, and never as a pass', () => {
    const result = parseRunText(rawFile(rawRepeat({ checks: { a: null, b: 'maybe', c: true, d: false }, passed: false })))
    if (!result.ok) throw new Error(result.error)
    const checks = result.value.cases[0]?.runs[0]?.checks ?? []
    expect(checks.map((check) => [check.name, check.state])).toEqual([
      ['a', 'not-checked'],
      ['b', 'unclear'],
      ['c', 'pass'],
      ['d', 'fail'],
    ])
    expect(checks[1]?.rawText).toBe('maybe')
  })

  it('counts a run as passed only when it finished', () => {
    const crashed = parseRunText(rawFile(rawRepeat({ status: 'crashed', passed: true })))
    if (!crashed.ok) throw new Error(crashed.error)
    expect(crashed.value.cases[0]?.runs[0]?.counted).toBe(false)
  })
})

describe('the case file', () => {
  it('names the line that is wrong', () => {
    expect(parseCaseSpecs('{"id":"a","group":"g","turns":["hi"]}\nnot json')).toEqual({
      ok: false,
      error: 'Line 2 of the case file is not valid JSON.',
    })
    expect(parseCaseSpecs('{"id":"a","group":"g","turns":"hi"}')).toEqual({
      ok: false,
      error: 'Line 1 of the case file: turns should be a list but is the text "hi".',
    })
  })

  it('has the same case names as the last full run', () => {
    const names = new Set(realRun('after-fixes').cases.map((item) => item.id))
    expect(new Set(realSpecs().map((spec) => spec.id))).toEqual(names)
  })
})

describe('the index', () => {
  it('refuses an index with no runs', () => {
    const data: unknown = JSON.parse(dataText('index.json'))
    expect(parseIndex(data).ok).toBe(true)
    expect(parseIndex({ source: { repo: 'r', branch: 'b', commit: 'c' }, cases: 'c', defaults: { a: 'x', b: 'y' }, runs: [] }).ok).toBe(false)
  })
})
