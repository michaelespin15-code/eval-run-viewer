import type { CaseComparison, Comparison, EvalRun, ViewState } from '../lib/types'
import { changedParts, tallyOfCases } from '../lib/compare'
import { formatHash } from '../lib/url'
import { changedPartsSentence, countWithPercent, countWords, groupWords } from '../lib/words'

const MOST_NAMED = 8

interface Props {
  comparison: Comparison
  runA: EvalRun
  runB: EvalRun
  labelA: string
  labelB: string
  view: ViewState
}

function MovedCases({ shared, view }: { shared: CaseComparison[]; view: ViewState }) {
  const moved = shared.filter((item) => item.label !== 'same')
  if (moved.length === 0) return null
  const hidden = moved.length - MOST_NAMED
  return (
    <>
      <ul className="singles" aria-label="Cases that changed">
        {moved.slice(0, MOST_NAMED).map((item) => (
          <li key={item.id}>
            <a href={formatHash({ ...view, caseId: item.id, repeat: 1 })}>{item.id}</a>: {item.label}, from{' '}
            {countWords(item.tallyA)} to {countWords(item.tallyB)}
          </li>
        ))}
      </ul>
      {hidden > 0 ? <p className="note">And {hidden} more in the list of cases below.</p> : null}
    </>
  )
}

export function Summary({ comparison, runA, runB, labelA, labelB, view }: Props) {
  const { changes, shared } = comparison
  return (
    <section aria-labelledby="summary-heading">
      <h2 id="summary-heading">Summary</h2>
      <p>
        On the {shared.length} cases in both runs: A passed {countWithPercent(comparison.overallA)}, B passed{' '}
        {countWithPercent(comparison.overallB)}. Of those cases, {changes.better} better, {changes.worse} worse,{' '}
        {changes['one run apart']} one run apart, {changes.same} same.
      </p>
      <MovedCases shared={shared} view={view} />
      <p>{changedPartsSentence(changedParts(runA, runB))}</p>
      <p className="note">
        Counting every case in each file: A passed {countWithPercent(tallyOfCases(runA.cases))}, B passed{' '}
        {countWithPercent(tallyOfCases(runB.cases))}.
      </p>
      <table className="plain">
        <caption>Runs passed, by group, on the cases in both runs</caption>
        <thead>
          <tr>
            <th scope="col">Group</th>
            <th scope="col">Cases</th>
            <th scope="col"><span className="slot-name">A:</span> {labelA}</th>
            <th scope="col"><span className="slot-name">B:</span> {labelB}</th>
          </tr>
        </thead>
        <tbody>
          {comparison.groups.map((row) => (
            <tr key={row.group}>
              <th scope="row">{groupWords(row.group)}</th>
              <td>{row.cases}</td>
              <td>{countWithPercent(row.a)}</td>
              <td>{countWithPercent(row.b)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </section>
  )
}
