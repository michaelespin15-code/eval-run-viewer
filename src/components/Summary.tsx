import type { Comparison, EvalRun } from '../lib/types'
import { tallyOfCases } from '../lib/compare'
import { countWithPercent, groupWords } from '../lib/words'

interface Props {
  comparison: Comparison
  runA: EvalRun
  runB: EvalRun
  labelA: string
  labelB: string
}

export function Summary({ comparison, runA, runB, labelA, labelB }: Props) {
  const { changes, shared } = comparison
  return (
    <section aria-labelledby="summary-heading">
      <h2 id="summary-heading">Summary</h2>
      <p>
        Each run on its own: A passed {countWithPercent(tallyOfCases(runA.cases))} runs, B passed{' '}
        {countWithPercent(tallyOfCases(runB.cases))} runs.
      </p>
      <p>
        On the {shared.length} cases in both runs: A passed {countWithPercent(comparison.overallA)}, B passed{' '}
        {countWithPercent(comparison.overallB)}. Of those cases, {changes.better} better, {changes.worse} worse,{' '}
        {changes['one run apart']} one run apart, {changes.same} same.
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
