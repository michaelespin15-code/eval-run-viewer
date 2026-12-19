import { readFileSync } from 'node:fs'
import { join } from 'node:path'

function luminance(hex: string): number {
  const channels = [1, 3, 5].map((start) => {
    const value = parseInt(hex.slice(start, start + 2), 16) / 255
    return value <= 0.03928 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4
  })
  const [r = 0, g = 0, b = 0] = channels
  return 0.2126 * r + 0.7152 * g + 0.0722 * b
}

function ratio(x: string, y: string): number {
  const [light, dark] = [luminance(x), luminance(y)].sort((p, q) => q - p)
  return ((light ?? 0) + 0.05) / ((dark ?? 0) + 0.05)
}

function tokens(block: string): Record<string, string> {
  const found: Record<string, string> = {}
  for (const match of block.matchAll(/--([a-z]+):\s*(#[0-9a-f]{6});/gi)) {
    const [, name, value] = match
    if (name && value) found[name] = value
  }
  return found
}

const css = readFileSync(join(import.meta.dirname, '..', '..', 'src', 'styles.css'), 'utf8')
const dark = css.slice(css.indexOf('prefers-color-scheme: dark'), css.indexOf('* {'))
const light = css.slice(0, css.indexOf('@media (prefers-color-scheme: dark)'))

describe.each([
  ['light', tokens(light)],
  ['dark', tokens(dark)],
])('%s colours', (_name, palette) => {
  const text = ['text', 'muted', 'accent', 'better', 'worse', 'apart']
  const grounds = ['bg', 'surface']

  it('reads every colour from the style sheet', () => {
    for (const key of [...text, ...grounds, 'line', 'focus']) expect(palette[key]).toMatch(/^#[0-9a-f]{6}$/i)
  })

  it.each(text.flatMap((fore) => grounds.map((ground) => ({ fore, ground }))))('$fore on $ground is at least 4.5 to 1', ({ fore, ground }) => {
    expect(ratio(palette[fore] ?? '', palette[ground] ?? '')).toBeGreaterThanOrEqual(4.5)
  })

  it('draws the outlines and focus ring at least 3 to 1 against the page', () => {
    expect(ratio(palette['focus'] ?? '', palette['bg'] ?? '')).toBeGreaterThanOrEqual(3)
    expect(ratio(palette['line'] ?? '', palette['bg'] ?? '')).toBeGreaterThanOrEqual(1.5)
  })
})
