import type {
  CaseRuns,
  CaseSpec,
  CheckEntry,
  CheckState,
  DataIndex,
  EvalRun,
  Parsed,
  RepeatRun,
  RunListing,
} from './types'

class BadFile extends Error {}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function describe(value: unknown): string {
  if (value === null) return 'nothing (null)'
  if (Array.isArray(value)) return 'a list'
  if (typeof value === 'string') return `the text "${value.length > 30 ? `${value.slice(0, 30)}...` : value}"`
  if (typeof value === 'number') return `the number ${String(value)}`
  if (typeof value === 'boolean') return `the value ${String(value)}`
  if (typeof value === 'object') return 'an object'
  return 'a missing value'
}

function fail(where: string, wanted: string, found: unknown): never {
  throw new BadFile(`${where} should be ${wanted} but is ${describe(found)}.`)
}

function needRecord(value: unknown, where: string): Record<string, unknown> {
  if (!isRecord(value)) fail(where, 'an object', value)
  return value
}

function needList(value: unknown, where: string): unknown[] {
  if (!Array.isArray(value)) fail(where, 'a list', value)
  return value
}

function needText(value: unknown, where: string): string {
  if (typeof value !== 'string' || value === '') fail(where, 'some text', value)
  return value
}

function needFlag(value: unknown, where: string): boolean {
  if (typeof value !== 'boolean') fail(where, 'true or false', value)
  return value
}

function needCount(value: unknown, where: string): number {
  if (typeof value !== 'number' || !Number.isInteger(value) || value < 1) {
    fail(where, 'a whole number of 1 or more', value)
  }
  return value
}

function optionalText(value: unknown, where: string): string {
  if (value === undefined || value === null) return ''
  if (typeof value !== 'string') fail(where, 'text', value)
  return value
}

function optionalNumber(value: unknown, where: string): number | null {
  if (value === undefined || value === null) return null
  if (typeof value !== 'number' || !Number.isFinite(value)) fail(where, 'a number', value)
  return value
}

function textList(value: unknown, where: string): string[] {
  return needList(value, where).map((item, i) => {
    if (typeof item !== 'string') fail(`${where}[${String(i)}]`, 'text', item)
    return item
  })
}

function checkState(value: unknown): { state: CheckState; rawText: string } {
  if (value === true) return { state: 'pass', rawText: '' }
  if (value === false) return { state: 'fail', rawText: '' }
  if (value === null || value === undefined) return { state: 'not-checked', rawText: '' }
  return { state: 'unclear', rawText: typeof value === 'string' ? value : JSON.stringify(value) }
}

function detailText(value: unknown): string {
  if (typeof value === 'string') return value
  return JSON.stringify(value)
}

function parseChecks(checks: unknown, details: unknown, where: string): CheckEntry[] {
  const checkMap = needRecord(checks, `${where}.checks`)
  const detailMap = details === undefined || details === null ? {} : needRecord(details, `${where}.details`)
  return Object.entries(checkMap).map(([name, value]) => ({
    name,
    ...checkState(value),
    detail: name in detailMap ? detailText(detailMap[name]) : '',
  }))
}

function parseRepeat(raw: unknown, where: string): RepeatRun {
  const item = needRecord(raw, where)
  const status = needText(item['status'], `${where}.status`)
  const passedFlag = needFlag(item['passed'], `${where}.passed`)
  return {
    repeat: needCount(item['repeat'], `${where}.repeat`),
    status,
    passedFlag,
    counted: passedFlag && status === 'finished',
    checks: parseChecks(item['checks'], item['details'], where),
    replies: textList(item['replies'], `${where}.replies`),
    toolCalls: textList(item['tool_calls'], `${where}.tool_calls`),
    seconds: optionalNumber(item['seconds'], `${where}.seconds`),
    costUsd: optionalNumber(item['cost_usd'], `${where}.cost_usd`),
    judgeReason: optionalText(item['judge_reason'], `${where}.judge_reason`),
  }
}

function parseCase(raw: unknown, index: number): CaseRuns {
  const where = `cases[${String(index)}]`
  const item = needRecord(raw, where)
  const id = needText(item['id'], `${where}.id`)
  const runList = needList(item['runs'], `${where}.runs`)
  if (runList.length === 0) throw new BadFile(`${where} (${id}) has no runs.`)
  const runs = runList.map((run, i) => parseRepeat(run, `${where}.runs[${String(i)}]`))
  const seen = new Set<number>()
  for (const run of runs) {
    if (seen.has(run.repeat)) throw new BadFile(`Case ${id} lists repeat ${String(run.repeat)} twice.`)
    seen.add(run.repeat)
  }
  runs.sort((x, y) => x.repeat - y.repeat)
  return { id, group: needText(item['group'], `${where}.group`), runs }
}

function parseStatedTotal(raw: unknown): { runs: number; passes: number } | null {
  if (!isRecord(raw)) return null
  const { runs, passes } = raw
  if (typeof runs === 'number' && typeof passes === 'number') return { runs, passes }
  return null
}

function readRun(data: unknown): EvalRun {
  const top = needRecord(data, 'The file')
  const cases = needList(top['cases'], 'cases').map(parseCase)
  if (cases.length === 0) throw new BadFile('The file has no cases.')
  const seen = new Set<string>()
  for (const item of cases) {
    if (seen.has(item.id)) throw new BadFile(`Case ${item.id} appears twice in the file.`)
    seen.add(item.id)
  }
  return {
    runAt: optionalText(top['run_at'], 'run_at'),
    model: optionalText(top['model'], 'model'),
    partial: top['partial'] === true,
    cases,
    statedTotal: parseStatedTotal(top['total']),
  }
}

function guarded<T>(read: () => T): Parsed<T> {
  try {
    return { ok: true, value: read() }
  } catch (problem) {
    if (problem instanceof BadFile) return { ok: false, error: problem.message }
    throw problem
  }
}

export function parseRun(data: unknown): Parsed<EvalRun> {
  return guarded(() => readRun(data))
}

export function parseRunText(text: string): Parsed<EvalRun> {
  let data: unknown
  try {
    data = JSON.parse(text)
  } catch {
    return { ok: false, error: 'This file is not valid JSON, so it cannot be read as a results file.' }
  }
  return parseRun(data)
}

function parseCaseLine(line: string, number: number): CaseSpec {
  let data: unknown
  try {
    data = JSON.parse(line)
  } catch {
    throw new BadFile(`Line ${String(number)} of the case file is not valid JSON.`)
  }
  const where = `Line ${String(number)} of the case file`
  const item = needRecord(data, where)
  return {
    id: needText(item['id'], `${where}: id`),
    group: needText(item['group'], `${where}: group`),
    turns: textList(item['turns'], `${where}: turns`),
    why: optionalText(item['why'], `${where}: why`),
  }
}

export function parseCaseSpecs(text: string): Parsed<CaseSpec[]> {
  return guarded(() =>
    text
      .split('\n')
      .map((line, i) => ({ line: line.trim(), number: i + 1 }))
      .filter(({ line }) => line !== '')
      .map(({ line, number }) => parseCaseLine(line, number)),
  )
}

function parseListing(raw: unknown, index: number): RunListing {
  const where = `index.json runs[${String(index)}]`
  const item = needRecord(raw, where)
  return {
    id: needText(item['id'], `${where}.id`),
    label: needText(item['label'], `${where}.label`),
    file: needText(item['file'], `${where}.file`),
    note: optionalText(item['note'], `${where}.note`),
  }
}

function readIndex(data: unknown): DataIndex {
  const top = needRecord(data, 'index.json')
  const source = needRecord(top['source'], 'index.json source')
  const defaults = needRecord(top['defaults'], 'index.json defaults')
  const runs = needList(top['runs'], 'index.json runs').map(parseListing)
  if (runs.length === 0) throw new BadFile('index.json lists no runs.')
  return {
    source: {
      repo: needText(source['repo'], 'index.json source.repo'),
      branch: needText(source['branch'], 'index.json source.branch'),
      commit: needText(source['commit'], 'index.json source.commit'),
    },
    casesFile: needText(top['cases'], 'index.json cases'),
    defaultA: needText(defaults['a'], 'index.json defaults.a'),
    defaultB: needText(defaults['b'], 'index.json defaults.b'),
    runs,
  }
}

export function parseIndex(data: unknown): Parsed<DataIndex> {
  return guarded(() => readIndex(data))
}
