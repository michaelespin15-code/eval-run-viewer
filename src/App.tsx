import { useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react'
import { CaseTable, SingleList } from './components/CaseTable'
import { CaseView } from './components/CaseView'
import { RunPicker } from './components/RunPicker'
import { Summary } from './components/Summary'
import { compareRuns } from './lib/compare'
import { keepShared, keepSingle, matchesSearch, specLookup } from './lib/filter'
import { fetchText, loadIndex, loadRun } from './lib/load'
import type { TextLoader } from './lib/load'
import { parseRunText } from './lib/parse'
import type { CaseSpec, DataIndex, EvalRun, FilterName, RunListing, ViewState } from './lib/types'
import { formatHash, parseHash } from './lib/url'

type Loaded = { state: 'ready'; run: EvalRun } | { state: 'failed'; message: string }

function subscribeToHash(notify: () => void): () => void {
  window.addEventListener('hashchange', notify)
  return () => { window.removeEventListener('hashchange', notify) }
}

function readHash(): string {
  return window.location.hash
}

interface Props {
  loadText?: TextLoader
  dataDir?: string
}

export function App({ loadText = fetchText, dataDir = 'data' }: Props) {
  const [data, setData] = useState<{ index: DataIndex; specs: CaseSpec[] } | null>(null)
  const [dataError, setDataError] = useState('')

  useEffect(() => {
    void loadIndex(loadText, dataDir).then((result) => {
      if (result.ok) setData(result.value)
      else setDataError(result.error)
    })
  }, [loadText, dataDir])

  if (dataError !== '') {
    return (
      <main>
        <h1>Eval run viewer</h1>
        <p role="alert" className="problem">The saved runs could not be loaded. {dataError}</p>
      </main>
    )
  }
  if (!data) {
    return (
      <main>
        <h1>Eval run viewer</h1>
        <p>Loading the saved runs.</p>
      </main>
    )
  }
  return <Viewer index={data.index} specs={data.specs} loadText={loadText} dataDir={dataDir} />
}

interface ViewerProps {
  index: DataIndex
  specs: CaseSpec[]
  loadText: TextLoader
  dataDir: string
}

function Viewer({ index, specs, loadText, dataDir }: ViewerProps) {
  const hash = useSyncExternalStore(subscribeToHash, readHash)
  const [locals, setLocals] = useState<RunListing[]>([])
  const [loaded, setLoaded] = useState<Record<string, Loaded>>({})
  const [fileProblem, setFileProblem] = useState('')
  const [filter, setFilter] = useState<FilterName>('all')
  const [search, setSearch] = useState('')
  const asked = useRef(new Set<string>())
  const heading = useRef<HTMLHeadingElement>(null)
  const firstRender = useRef(true)

  const listings = useMemo(() => [...index.runs, ...locals], [index.runs, locals])
  const requested = parseHash(hash, { a: index.defaultA, b: index.defaultB })
  const known = new Set(listings.map((item) => item.id))
  const view: ViewState = {
    ...requested,
    a: known.has(requested.a) ? requested.a : index.defaultA,
    b: known.has(requested.b) ? requested.b : index.defaultB,
  }
  const unknownRuns = [requested.a, requested.b].filter((id) => !known.has(id))

  useEffect(() => {
    for (const id of [view.a, view.b]) {
      const listing = index.runs.find((item) => item.id === id)
      if (!listing || asked.current.has(id)) continue
      asked.current.add(id)
      void loadRun(loadText, dataDir, listing.file).then((result) => {
        const entry: Loaded = result.ok ? { state: 'ready', run: result.value } : { state: 'failed', message: result.error }
        setLoaded((before) => ({ ...before, [id]: entry }))
      })
    }
  }, [view.a, view.b, index.runs, loadText, dataDir])

  useEffect(() => {
    if (firstRender.current) {
      firstRender.current = false
      return
    }
    heading.current?.focus()
  }, [view.caseId])

  const go = useCallback((next: ViewState) => {
    window.location.hash = formatHash(next)
  }, [])

  const onPick = (slot: 'A' | 'B', id: string) => {
    setFileProblem('')
    go(slot === 'A' ? { ...view, a: id } : { ...view, b: id })
  }

  const onFile = async (slot: 'A' | 'B', file: File) => {
    const result = parseRunText(await file.text())
    if (!result.ok) {
      setFileProblem(`${file.name} was not opened. ${result.error}`)
      return
    }
    setFileProblem('')
    let id = `file:${file.name}`
    for (let n = 2; known.has(id); n += 1) id = `file:${file.name} (${String(n)})`
    setLocals((before) => [...before, { id, label: `File: ${file.name}`, file: file.name, note: 'Opened from your computer. It is not saved anywhere.' }])
    setLoaded((before) => ({ ...before, [id]: { state: 'ready', run: result.value } }))
    onPick(slot, id)
  }

  const entryA = loaded[view.a]
  const entryB = loaded[view.b]
  const labelOf = (id: string) => listings.find((item) => item.id === id)?.label ?? id
  const specById = useMemo(() => specLookup(specs), [specs])

  return (
    <>
      <header>
        <h1>Eval run viewer</h1>
        <p>
          Which test callers got better, which got worse, and what did the agent say? Pick two saved runs of the booking agent.
          The runs come from {index.source.repo}, branch {index.source.branch}, commit {index.source.commit}. Everyone in
          them is invented.
        </p>
      </header>
      <main>
        <section aria-labelledby="runs-heading">
          <h2 id="runs-heading">Runs to compare</h2>
          {view.caseId !== null ? (
            <p>
              A: {labelOf(view.a)}. B: {labelOf(view.b)}.
            </p>
          ) : null}
          <details open={view.caseId === null || fileProblem !== ''} key={view.caseId === null ? 'list' : 'case'}>
            <summary>Choose other runs</summary>
            <RunPicker a={view.a} b={view.b} listings={listings} onPick={onPick} onFile={onFile} />
          </details>
          {fileProblem !== '' ? <p role="alert" className="problem">{fileProblem}</p> : null}
          {unknownRuns.length > 0 ? (
            <p role="status" className="problem">
              This link names a run that is not in the list ({unknownRuns.join(', ')}), so the default run is shown instead.
              A run opened from a file cannot be linked.
            </p>
          ) : null}
        </section>
        {renderBody()}
      </main>
    </>
  )

  function renderBody() {
    const failed = [entryA, entryB].find((entry) => entry?.state === 'failed')
    if (failed?.state === 'failed') return <p role="alert" className="problem">{failed.message}</p>
    if (entryA?.state !== 'ready' || entryB?.state !== 'ready') return <p>Loading the chosen runs.</p>
    const labelA = labelOf(view.a)
    const labelB = labelOf(view.b)
    if (view.caseId !== null) {
      return (
        <CaseView
          ref={heading}
          view={view}
          spec={specById.get(view.caseId)}
          caseA={entryA.run.cases.find((item) => item.id === view.caseId)}
          caseB={entryB.run.cases.find((item) => item.id === view.caseId)}
          labelA={labelA}
          labelB={labelB}
        />
      )
    }
    const comparison = compareRuns(entryA.run, entryB.run)
    const textOf = (id: string) => ({ id, turns: specById.get(id)?.turns ?? [] })
    const rows = comparison.shared.filter((item) => keepShared(item, filter) && matchesSearch(textOf(item.id), search))
    const onlyA = comparison.onlyA.filter((item) => keepSingle(item, filter) && matchesSearch(textOf(item.id), search))
    const onlyB = comparison.onlyB.filter((item) => keepSingle(item, filter) && matchesSearch(textOf(item.id), search))
    return (
      <>
        <Summary comparison={comparison} runA={entryA.run} runB={entryB.run} labelA={labelA} labelB={labelB} view={view} />
        <section aria-labelledby="cases-heading">
          <h2 id="cases-heading">Cases</h2>
          <div className="controls">
            <fieldset>
              <legend>Show</legend>
              {(['all', 'changed', 'failing'] as const).map((name) => (
                <label key={name} className="choice">
                  <input type="radio" name="filter" value={name} checked={filter === name} onChange={() => { setFilter(name) }} />
                  {name === 'all' ? 'All' : name === 'changed' ? 'Changed' : 'Failing'}
                </label>
              ))}
            </fieldset>
            <div className="search">
              <label htmlFor="search-box">Search case names and caller words</label>
              <input id="search-box" type="search" value={search} onChange={(event) => { setSearch(event.target.value) }} />
            </div>
          </div>
          <p className="note" aria-live="polite">
            Showing {rows.length} of {comparison.shared.length} cases that both runs have. Changed means better, worse or
            one run apart. Failing means a repeat did not pass in either run. Changed cases come first, worse before better.
          </p>
          {rows.length > 0 ? <CaseTable rows={rows} view={view} /> : <p>No case matches.</p>}
          <SingleList
            heading="Only in run A"
            intro="These cases are not in run B. They are not counted as better or worse."
            rows={onlyA}
            view={view}
          />
          <SingleList
            heading="Only in run B"
            intro="These cases are not in run A. They are not counted as better or worse."
            rows={onlyB}
            view={view}
          />
        </section>
      </>
    )
  }
}
