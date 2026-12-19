// @vitest-environment jsdom
import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { App } from '../src/App'
import { dataText, loadFromDisk } from './helpers'

function rowAt(rows: HTMLElement[], position: number): HTMLElement {
  const row = rows[position]
  if (!row) throw new Error(`no row at ${String(position)}`)
  return row
}

async function openApp() {
  const user = userEvent.setup()
  render(<App loadText={loadFromDisk} />)
  await screen.findByRole('heading', { name: 'Summary' })
  return user
}

beforeEach(() => {
  window.location.hash = ''
})

describe('the main flow', () => {
  it('opens before and after the fixes and says the numbers in counts first, percent second', async () => {
    await openApp()
    expect(screen.getByRole('combobox', { name: 'Run A' })).toHaveDisplayValue('Before the fixes')
    expect(screen.getByRole('combobox', { name: 'Run B' })).toHaveDisplayValue('After the fixes')
    expect(screen.getByText(/Counting every case in each file: A passed 85 of 93 \(91%\), B passed 105 of 108 \(97%\)/)).toBeInTheDocument()
    expect(screen.getByText(/On the 31 cases in both runs: A passed 85 of 93 \(91%\), B passed 90 of 93 \(97%\)/)).toBeInTheDocument()
  })

  it('names the changed cases in the summary, with a link to each', async () => {
    const user = await openApp()
    const moved = within(screen.getByRole('list', { name: 'Cases that changed' }))
    expect(moved.getAllByRole('listitem').map((item) => item.textContent)).toEqual([
      'book_consult_new_person: better, from 0 of 3 to 3 of 3',
      'book_existing_filling_friday: better, from 0 of 3 to 3 of 3',
      'rule_double_booking: one run apart, from 1 of 3 to 0 of 3',
    ])
    await user.click(moved.getByRole('link', { name: 'book_consult_new_person' }))
    expect(await screen.findByRole('heading', { level: 2, name: 'book_consult_new_person' })).toBeInTheDocument()
  })

  it('says what changed between the two runs, and warns that the test changed too', async () => {
    await openApp()
    expect(
      screen.getByText(/Changed between A and B: the tool descriptions, the booking rules and tool code, the case file, the graders\. The test itself changed too/),
    ).toBeInTheDocument()
  })

  it('lists changed cases first with a word for each change', async () => {
    await openApp()
    const rows = within(screen.getByRole('table', { name: /Cases in both runs/ })).getAllByRole('row')
    expect(within(rowAt(rows, 1)).getByText('better')).toBeInTheDocument()
    expect(within(rowAt(rows, 3)).getByText('one run apart')).toBeInTheDocument()
    expect(rows).toHaveLength(32)
  })

  it('lists the five new cases apart, not as better or worse', async () => {
    await openApp()
    const section = screen.getByRole('region', { name: 'Only in run B' })
    expect(within(section).getAllByRole('listitem')).toHaveLength(5)
  })

  it('opens a case, shows the conversation and the failed check in words, and Back returns', async () => {
    const user = await openApp()
    await user.click(within(screen.getByRole('table', { name: /Cases in both runs/ })).getByRole('link', { name: 'rule_double_booking' }))
    expect(await screen.findByRole('heading', { level: 2, name: 'rule_double_booking' })).toHaveFocus()
    expect(screen.getByText(/Why this case exists/)).toBeInTheDocument()
    expect(screen.getAllByText('Caller').length).toBeGreaterThan(0)
    expect(screen.getAllByText('Agent').length).toBeGreaterThan(0)
    expect(window.location.hash).toBe('#a=before-fixes&b=after-fixes&case=rule_double_booking&repeat=1')
    expect(screen.getAllByText(/The wrong number of appointments was made/).length).toBeGreaterThan(0)
    expect(screen.getAllByText(/Detail: 0 new rows, wanted 1 to 1/).length).toBeGreaterThan(0)

    await user.click(screen.getByRole('link', { name: /Repeat 2/ }))
    expect(window.location.hash).toContain('repeat=2')
    expect(await screen.findAllByText(/Repeat 2 (passed|failed)\./, { selector: 'p.outcome' })).toHaveLength(2)

    window.history.back()
    await waitFor(() => { expect(window.location.hash).toContain('repeat=1') })
    window.history.back()
    await screen.findByRole('heading', { name: 'Summary' })
  })

  it('opens straight to a case from a link', async () => {
    window.location.hash = '#a=original&b=after-fixes&case=book_new_patient_exam&repeat=3'
    render(<App loadText={loadFromDisk} />)
    expect(await screen.findByRole('heading', { level: 2, name: 'book_new_patient_exam' })).toBeInTheDocument()
    expect(screen.getByRole('combobox', { name: 'Run A' })).toHaveDisplayValue('First run, original agent')
    expect(await screen.findAllByText(/Repeat 3 passed\./)).toHaveLength(2)
  })

  it('says so for a case that neither run has, and for a repeat that is missing', async () => {
    window.location.hash = '#case=not_a_case'
    render(<App loadText={loadFromDisk} />)
    expect(await screen.findByRole('heading', { name: 'No case named not_a_case' })).toBeInTheDocument()
    window.location.hash = '#case=book_new_patient_exam&repeat=9'
    expect(await screen.findAllByText(/has no repeat 9/)).toHaveLength(2)
  })

  it('falls back to the default run for a link that names an unknown run', async () => {
    window.location.hash = '#a=nope&b=after-fixes'
    render(<App loadText={loadFromDisk} />)
    expect(await screen.findByRole('status')).toHaveTextContent('nope')
    expect(screen.getByRole('combobox', { name: 'Run A' })).toHaveDisplayValue('Before the fixes')
  })
})

describe('filter and search', () => {
  it('shows only the changed cases', async () => {
    const user = await openApp()
    await user.click(screen.getByRole('radio', { name: 'Changed' }))
    expect(within(screen.getByRole('table', { name: /Cases in both runs/ })).getAllByRole('row')).toHaveLength(4)
    expect(screen.queryByRole('region', { name: 'Only in run B' })).not.toBeInTheDocument()
  })

  it('finds a case by words the caller says', async () => {
    const user = await openApp()
    await user.type(screen.getByRole('searchbox', { name: /Search case names and caller words/ }), 'insurance')
    const rows = within(screen.getByRole('table', { name: /Cases in both runs/ })).getAllByRole('row')
    expect(rows.length).toBeGreaterThan(1)
    expect(rows.length).toBeLessThan(10)
    await user.clear(screen.getByRole('searchbox'))
    await user.type(screen.getByRole('searchbox'), 'zzzzqq')
    expect(screen.getByText('No case matches.')).toBeInTheDocument()
  })
})

describe('opening a file from the computer', () => {
  it('gives a plain message for a file that is not JSON, and the page stays usable', async () => {
    const user = await openApp()
    const input = screen.getByLabelText('Or open a results.json from your computer as run A')
    await user.upload(input, new File(['{ nope'], 'broken.json', { type: 'application/json' }))
    expect(await screen.findByRole('alert')).toHaveTextContent('broken.json was not opened. This file is not valid JSON')
    expect(screen.getByRole('heading', { name: 'Summary' })).toBeInTheDocument()
  })

  it('says which field is wrong in a file that is JSON but not a results file', async () => {
    const user = await openApp()
    const input = screen.getByLabelText('Or open a results.json from your computer as run B')
    const bad = JSON.stringify({ cases: [{ id: 'x', group: 'g', runs: [{ repeat: 1, status: 'finished', passed: 'yes', checks: {}, replies: [], tool_calls: [] }] }] })
    await user.upload(input, new File([bad], 'wrong.json', { type: 'application/json' }))
    expect(await screen.findByRole('alert')).toHaveTextContent('cases[0].runs[0].passed should be true or false but is the text "yes"')
    expect(screen.getByRole('combobox', { name: 'Run B' })).toHaveDisplayValue('After the fixes')
  })

  it('opens a good file as a run and compares it', async () => {
    const user = await openApp()
    const input = screen.getByLabelText('Or open a results.json from your computer as run A')
    await user.upload(input, new File([dataText('second-run.json')], 'mine.json', { type: 'application/json' }))
    await waitFor(() => { expect(screen.getByRole('combobox', { name: 'Run A' })).toHaveDisplayValue('File: mine.json') })
    expect(await screen.findByText(/On the 24 cases in both runs: A passed 67 of 72 \(93%\), B passed 69 of 72 \(96%\)/)).toBeInTheDocument()
  })
})

describe('when the saved runs cannot be loaded', () => {
  it('says so instead of showing a blank page', async () => {
    render(<App loadText={() => Promise.reject(new Error('Could not load data/index.json (404).'))} />)
    expect(await screen.findByRole('alert')).toHaveTextContent('The saved runs could not be loaded. Could not load data/index.json (404).')
  })
})
