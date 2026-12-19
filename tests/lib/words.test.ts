import { changedPartsSentence, checkSentence, groupWords } from '../../src/lib/words'

describe('names that come from a file', () => {
  it('reads a name that every object has as plain text', () => {
    expect(groupWords('constructor')).toBe('constructor')
    expect(checkSentence({ name: 'constructor', state: 'fail', rawText: '', detail: '' })).toBe('Check "constructor" failed')
  })
})

describe('the sentence on what changed', () => {
  it('says when nothing changed and when the file does not say', () => {
    expect(changedPartsSentence([])).toMatch(/same agent, cases and graders/)
    expect(changedPartsSentence(null)).toMatch(/cannot tell what changed/)
  })

  it('warns only when the cases or graders moved', () => {
    expect(changedPartsSentence(['prompt'])).toBe('Changed between A and B: the prompt.')
    expect(changedPartsSentence(['graders'])).toMatch(/The test itself changed too/)
  })
})

describe('the match check', () => {
  it('does not claim an appointment exists, because it also passes when none was made', () => {
    expect(checkSentence({ name: 'match', state: 'pass', rawText: '', detail: '' })).toBe('No new appointment differs from what the caller asked for')
  })
})
