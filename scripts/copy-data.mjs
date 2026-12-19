// Copies the saved eval runs and the case file out of a booking-agent checkout
// into public/data, and writes index.json naming each run in plain words.
// Usage: npm run data -- <path to the booking-agent folder>
import { execFileSync } from 'node:child_process'
import { copyFileSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { join, resolve } from 'node:path'

const RUNS = [
  {
    id: 'original',
    from: 'evals/experiments/original/results.json',
    label: 'First run, original agent',
    note: 'The first full run, before any change to the agent. 30 cases.',
  },
  {
    id: 'before-fixes',
    from: 'evals/experiments/before-fixes/results.json',
    label: 'Before the fixes',
    note: 'The agent as it was before the booking fixes. 31 cases.',
  },
  {
    id: 'new-cases-before',
    from: 'evals/experiments/new-cases-before/results.json',
    label: 'Five new cases, before the fixes',
    note: 'Only the five cases written before the fixes, run on the old agent. Partial run.',
  },
  {
    id: 'after-fixes',
    from: 'evals/results.json',
    label: 'After the fixes',
    note: 'The agent after the booking fixes. All 36 cases.',
  },
  {
    id: 'second-run',
    from: 'evals/experiments/second-run/results.json',
    label: 'Second run after the fixes',
    note: 'A second run of the fixed agent on booking, rules and known facts only. Partial run.',
  },
]

function git(repo, args) {
  try {
    return execFileSync('git', ['-C', repo, ...args], { encoding: 'utf8' }).trim()
  } catch {
    return 'unknown'
  }
}

function checkIsJson(path) {
  JSON.parse(readFileSync(path, 'utf8'))
}

function main() {
  const arg = process.argv[2]
  if (!arg) {
    console.error('Give the path to the booking-agent folder: npm run data -- <path>')
    process.exit(1)
  }
  const repo = resolve(arg)
  const out = resolve('public/data')
  mkdirSync(out, { recursive: true })

  copyFileSync(join(repo, 'evals/cases.jsonl'), join(out, 'cases.jsonl'))
  const runs = RUNS.map((run) => {
    const source = join(repo, run.from)
    checkIsJson(source)
    copyFileSync(source, join(out, `${run.id}.json`))
    return { id: run.id, label: run.label, file: `${run.id}.json`, note: run.note }
  })
  const index = {
    source: { repo: 'booking-agent', branch: git(repo, ['rev-parse', '--abbrev-ref', 'HEAD']), commit: git(repo, ['rev-parse', '--short', 'HEAD']) },
    cases: 'cases.jsonl',
    defaults: { a: 'before-fixes', b: 'after-fixes' },
    runs,
  }
  writeFileSync(join(out, 'index.json'), `${JSON.stringify(index, null, 2)}\n`)
  console.log(`Copied ${runs.length} runs and the case file from commit ${index.source.commit} (${index.source.branch}).`)
}

main()
