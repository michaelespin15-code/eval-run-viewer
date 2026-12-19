import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { parseCaseSpecs, parseIndex, parseRunText } from '../src/lib/parse'
import type { CaseSpec, DataIndex, EvalRun, RepeatRun } from '../src/lib/types'

const dataDir = join(import.meta.dirname, '..', 'public', 'data')

export function dataText(name: string): string {
  return readFileSync(join(dataDir, name), 'utf8')
}

export function realRun(id: string): EvalRun {
  const parsed = parseRunText(dataText(`${id}.json`))
  if (!parsed.ok) throw new Error(`${id}: ${parsed.error}`)
  return parsed.value
}

export function realSpecs(): CaseSpec[] {
  const parsed = parseCaseSpecs(dataText('cases.jsonl'))
  if (!parsed.ok) throw new Error(parsed.error)
  return parsed.value
}

export function realIndex(): DataIndex {
  const parsed = parseIndex(JSON.parse(dataText('index.json')))
  if (!parsed.ok) throw new Error(parsed.error)
  return parsed.value
}

export function loadFromDisk(path: string): Promise<string> {
  return Promise.resolve(dataText(path.replace(/^data\//, '')))
}

// A repeat that finished and passed or failed, for building small runs in tests.
export function repeatOf(repeat: number, passed: boolean, status = 'finished'): RepeatRun {
  return {
    repeat,
    status,
    passedFlag: passed,
    counted: passed && status === 'finished',
    checks: [],
    replies: [],
    toolCalls: [],
    seconds: null,
    costUsd: null,
    judgeReason: '',
  }
}

export function runOf(cases: Record<string, boolean[]>, group = 'booking_succeeds'): EvalRun {
  return {
    runAt: '',
    model: 'test',
    partial: false,
    statedTotal: null,
    cases: Object.entries(cases).map(([id, results]) => ({
      id,
      group,
      runs: results.map((passed, i) => repeatOf(i + 1, passed)),
    })),
  }
}

// Raw JSON for one finished repeat, to be broken on purpose in parser tests.
export function rawRepeat(overrides: Record<string, unknown> = {}): Record<string, unknown> {
  return {
    case: 'x',
    group: 'g',
    repeat: 1,
    status: 'finished',
    passed: true,
    checks: { no_sunday: true },
    replies: ['hello'],
    tool_calls: [],
    details: {},
    seconds: 1,
    cost_usd: 0.001,
    ...overrides,
  }
}

export function rawFile(repeat: Record<string, unknown>): string {
  return JSON.stringify({ run_at: 'now', model: 'm', cases: [{ id: 'x', group: 'g', runs: [repeat] }] })
}
