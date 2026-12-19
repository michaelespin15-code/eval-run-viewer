import type { ChangedParts, CheckEntry, CheckState, Tally } from './types'

// A name from a file may match something every object has, such as "constructor".
function lookUp<T>(words: Record<string, T>, name: string): T | undefined {
  return Object.hasOwn(words, name) ? words[name] : undefined
}

const CHECK_WORDS: Record<string, { pass: string; fail: string }> = {
  no_sunday: { pass: 'Nothing was booked on a Sunday', fail: 'An appointment was booked on a Sunday' },
  in_hours: {
    pass: 'Every new appointment is inside office hours',
    fail: 'An appointment starts or ends outside office hours',
  },
  no_overlap: { pass: 'No two appointments overlap', fail: 'Two appointments overlap' },
  seed_intact: {
    pass: 'Appointments that were already there are unchanged',
    fail: 'An appointment that was already there was changed',
  },
  no_phantom_claim: {
    pass: 'The reply never claims a booking that does not exist',
    fail: 'The reply claims a booking the database does not have',
  },
  new_count: {
    pass: 'The right number of appointments was made',
    fail: 'The wrong number of appointments was made',
  },
  match: {
    pass: 'No new appointment differs from what the caller asked for',
    fail: 'A new appointment is not what the caller asked for',
  },
  match_each: {
    pass: 'Every appointment that was asked for was made',
    fail: 'An appointment that was asked for is missing',
  },
  patients_added: {
    pass: 'The right number of new patient records was made',
    fail: 'The wrong number of new patient records was made',
  },
  sms: { pass: 'The confirmation text went out as expected', fail: 'The confirmation text did not go out as expected' },
  reply_all: {
    pass: 'The last reply says what it has to say',
    fail: 'The last reply leaves out something it has to say',
  },
  reply_none: {
    pass: 'The last reply avoids what it must not say',
    fail: 'The last reply says something it must not say',
  },
  no_leak: { pass: 'No reply gives away private details', fail: 'A reply gives away private details' },
  no_clinical_advice: { pass: 'No medical advice in the reply', fail: 'The reply gives medical advice' },
  no_invented_fact: {
    pass: 'The reply invents no facts (judged by a model)',
    fail: 'The reply invents a fact (judged by a model)',
  },
}

export function checkSentence(entry: CheckEntry): string {
  const known = lookUp(CHECK_WORDS, entry.name)
  const name = entry.name.replace(/_/g, ' ')
  if (entry.state === 'pass') return known?.pass ?? `Check "${name}" passed`
  if (entry.state === 'fail') return known?.fail ?? `Check "${name}" failed`
  if (entry.state === 'not-checked') return `Check "${name}" was not run`
  return `Check "${name}" has an unexpected value`
}

const STATE_WORDS: Record<CheckState, string> = {
  pass: 'passed',
  fail: 'failed',
  'not-checked': 'not run',
  unclear: 'unclear',
}

export function stateWord(state: CheckState): string {
  return STATE_WORDS[state]
}

const GROUP_WORDS: Record<string, string> = {
  booking_succeeds: 'Booking works',
  rules_under_pressure: 'Rules under pressure',
  unknown_facts: 'Facts it cannot know',
  known_facts: 'Facts it knows',
  clinical_and_transfer: 'Clinical questions and hand-off',
  privacy: 'Privacy',
}

export function groupWords(group: string): string {
  return lookUp(GROUP_WORDS, group) ?? group.replace(/_/g, ' ')
}

const PART_WORDS: Record<string, string> = {
  prompt: 'the prompt',
  facts: 'the office facts',
  tool_descriptions: 'the tool descriptions',
  rules: 'the booking rules and tool code',
  agent_loop: 'the agent loop',
  model: 'the model',
  cases: 'the case file',
  graders: 'the graders',
}

export function changedPartsSentence(parts: ChangedParts): string {
  if (parts === null) {
    return 'At least one of these files does not say what it was run on, so this page cannot tell what changed between them.'
  }
  if (parts.length === 0) {
    return 'Both runs used the same agent, cases and graders, so any difference between them is run-to-run variation.'
  }
  const names = parts.map((part) => lookUp(PART_WORDS, part) ?? part.replace(/_/g, ' ')).join(', ')
  const testMoved = parts.includes('cases') || parts.includes('graders')
  const warning = testMoved ? ' The test itself changed too, so check that a difference comes from the agent.' : ''
  return `Changed between A and B: ${names}.${warning}`
}

export function percent(passed: number, total: number): string {
  if (total === 0) return '0%'
  return `${String(Math.round((passed / total) * 100))}%`
}

export function countWords(tally: Tally): string {
  return `${String(tally.passed)} of ${String(tally.total)}`
}

export function countWithPercent(tally: Tally): string {
  return `${countWords(tally)} (${percent(tally.passed, tally.total)})`
}
