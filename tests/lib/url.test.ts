import { parseHash, formatHash } from '../../src/lib/url'
import type { ViewState } from '../../src/lib/types'

const defaults = { a: 'before-fixes', b: 'after-fixes' }

describe('the link in the address bar', () => {
  it('round trips the two runs, the case and the repeat', () => {
    const state: ViewState = { a: 'original', b: 'second-run', caseId: 'book_new_patient_exam', repeat: 3 }
    expect(parseHash(formatHash(state), defaults)).toEqual(state)
  })

  it('round trips a case id with awkward characters', () => {
    const state: ViewState = { a: 'file:my results (2).json', b: 'x', caseId: 'a&b=c #1', repeat: 2 }
    expect(parseHash(formatHash(state), defaults)).toEqual(state)
  })

  it('round trips the list page, with no case', () => {
    const state: ViewState = { a: 'original', b: 'after-fixes', caseId: null, repeat: 1 }
    expect(formatHash(state)).toBe('#a=original&b=after-fixes')
    expect(parseHash(formatHash(state), defaults)).toEqual(state)
  })

  it('opens the defaults when the address has no hash', () => {
    expect(parseHash('', defaults)).toEqual({ ...defaults, caseId: null, repeat: 1 })
  })

  it('survives a damaged link', () => {
    expect(parseHash('#case=&repeat=abc&a=', defaults)).toEqual({ a: '', b: 'after-fixes', caseId: null, repeat: 1 })
    expect(parseHash('#repeat=0&case=x', defaults).repeat).toBe(1)
    expect(parseHash('#repeat=-2&case=x', defaults).repeat).toBe(1)
    expect(parseHash('#%E0%A4%A', defaults).caseId).toBeNull()
  })
})
