import type { CaseComparison, CaseRuns, Tally, ViewState } from '../lib/types'
import { tallyOf } from '../lib/compare'
import { formatHash } from '../lib/url'
import { countWords, groupWords } from '../lib/words'

function tallyText(tally: Tally): string {
  const text = countWords(tally)
  return tally.notFinished > 0 ? `${text} (${String(tally.notFinished)} did not finish)` : text
}

interface TableProps {
  rows: CaseComparison[]
  view: ViewState
}

export function CaseTable({ rows, view }: TableProps) {
  return (
    <table className="cases">
      <caption className="visually-hidden">Cases in both runs, changed cases first</caption>
      <thead>
        <tr>
          <th scope="col">Case</th>
          <th scope="col">Run A</th>
          <th scope="col">Run B</th>
          <th scope="col">Change</th>
        </tr>
      </thead>
      <tbody>
        {rows.map((row) => (
          <tr key={row.id}>
            <th scope="row">
              <a href={formatHash({ ...view, caseId: row.id, repeat: 1 })}>{row.id}</a>
              <span className="group-name">{groupWords(row.group)}</span>
            </th>
            <td>{tallyText(row.tallyA)}</td>
            <td>{tallyText(row.tallyB)}</td>
            <td><span className={`change change-${row.label.replace(/ /g, '-')}`}>{row.label}</span></td>
          </tr>
        ))}
      </tbody>
    </table>
  )
}

interface SingleProps {
  heading: string
  intro: string
  rows: CaseRuns[]
  view: ViewState
}

export function SingleList({ heading, intro, rows, view }: SingleProps) {
  if (rows.length === 0) return null
  return (
    <section aria-label={heading}>
      <h3>{heading}</h3>
      <p className="note">{intro}</p>
      <ul className="singles">
        {rows.map((row) => (
          <li key={row.id}>
            <a href={formatHash({ ...view, caseId: row.id, repeat: 1 })}>{row.id}</a>{' '}
            <span className="note">{groupWords(row.group)}, passed {tallyText(tallyOf(row.runs))}</span>
          </li>
        ))}
      </ul>
    </section>
  )
}
