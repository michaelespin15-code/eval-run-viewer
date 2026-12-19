import { forwardRef } from 'react'
import { Transcript } from './Transcript'
import type { CaseRuns, CaseSpec, CheckEntry, RepeatRun, ViewState } from '../lib/types'
import { formatHash } from '../lib/url'
import { checkSentence, groupWords, stateWord } from '../lib/words'

function sortedChecks(checks: CheckEntry[]): CheckEntry[] {
  const rank = (entry: CheckEntry) => (entry.state === 'pass' ? 1 : 0)
  return [...checks].sort((x, y) => rank(x) - rank(y))
}

function outcomeWords(run: RepeatRun): string {
  if (run.status !== 'finished') return `did not finish (status: ${run.status})`
  return run.counted ? 'passed' : 'failed'
}

interface SideProps {
  slot: 'A' | 'B'
  runLabel: string
  found: CaseRuns | undefined
  repeat: number
  turns: string[]
}

function Side({ slot, runLabel, found, repeat, turns }: SideProps) {
  const heading = `Run ${slot}: ${runLabel}`
  if (!found) {
    return (
      <section className="side" aria-label={heading}>
        <h3>{heading}</h3>
        <p>This run does not include this case.</p>
      </section>
    )
  }
  const run = found.runs.find((item) => item.repeat === repeat)
  if (!run) {
    return (
      <section className="side" aria-label={heading}>
        <h3>{heading}</h3>
        <p>This run has no repeat {repeat} of this case. It has {found.runs.map((item) => item.repeat).join(', ')}.</p>
      </section>
    )
  }
  return (
    <section className="side" aria-label={heading}>
      <h3>{heading}</h3>
      <p className="outcome">Repeat {run.repeat} {outcomeWords(run)}.</p>
      <Transcript turns={turns} replies={run.replies} />
      <h4>Tools the agent called</h4>
      <p>{run.toolCalls.length === 0 ? 'None.' : run.toolCalls.join(', then ')}</p>
      <h4>Checks</h4>
      <ul className="checks">
        {sortedChecks(run.checks).map((entry) => (
          <li key={entry.name}>
            <span className={`state state-${entry.state}`}>{stateWord(entry.state)}</span> {checkSentence(entry)}
            {entry.state === 'unclear' ? <span className="detail"> The file says: {entry.rawText}</span> : null}
            {entry.detail !== '' ? <span className="detail"> Detail: {entry.detail}</span> : null}
          </li>
        ))}
      </ul>
      {run.judgeReason !== '' ? <p className="detail">The judge model said: {run.judgeReason}</p> : null}
    </section>
  )
}

interface Props {
  view: ViewState
  spec: CaseSpec | undefined
  caseA: CaseRuns | undefined
  caseB: CaseRuns | undefined
  labelA: string
  labelB: string
}

export const CaseView = forwardRef<HTMLHeadingElement, Props>(function CaseView(
  { view, spec, caseA, caseB, labelA, labelB },
  headingRef,
) {
  const caseId = view.caseId ?? ''
  const known = caseA ?? caseB
  const repeats = [...new Set([...(caseA?.runs ?? []), ...(caseB?.runs ?? [])].map((run) => run.repeat))].sort((x, y) => x - y)
  const back = formatHash({ ...view, caseId: null, repeat: 1 })
  if (!known) {
    return (
      <section aria-labelledby="case-heading">
        <p><a href={back}>Back to all cases</a></p>
        <h2 id="case-heading" tabIndex={-1} ref={headingRef}>No case named {caseId}</h2>
        <p>Neither of the two chosen runs has a case with this name.</p>
      </section>
    )
  }
  const turns = spec?.turns ?? []
  return (
    <section aria-labelledby="case-heading">
      <p><a href={back}>Back to all cases</a></p>
      <h2 id="case-heading" tabIndex={-1} ref={headingRef}>{known.id}</h2>
      <p className="note">{groupWords(known.group)}</p>
      <p><strong>Why this case exists.</strong> {spec ? spec.why : 'The case file has no entry for this case.'}</p>
      {spec ? null : <p className="note">The caller lines are not available, so only the agent&apos;s replies are shown.</p>}
      <nav aria-label="Repeats of this case">
        <ul className="repeats">
          {repeats.map((repeat) => {
            const a = caseA?.runs.find((run) => run.repeat === repeat)
            const b = caseB?.runs.find((run) => run.repeat === repeat)
            const current = repeat === view.repeat
            return (
              <li key={repeat}>
                <a href={formatHash({ ...view, repeat })} aria-current={current ? 'true' : undefined}>
                  Repeat {repeat}: A {a ? outcomeWords(a) : 'absent'}, B {b ? outcomeWords(b) : 'absent'}
                </a>
              </li>
            )
          })}
        </ul>
      </nav>
      <div className="sides">
        <Side slot="A" runLabel={labelA} found={caseA} repeat={view.repeat} turns={turns} />
        <Side slot="B" runLabel={labelB} found={caseB} repeat={view.repeat} turns={turns} />
      </div>
    </section>
  )
})
