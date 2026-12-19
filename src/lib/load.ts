import { parseCaseSpecs, parseIndex, parseRunText } from './parse'
import type { CaseSpec, DataIndex, EvalRun, Parsed } from './types'

export type TextLoader = (path: string) => Promise<string>

export const fetchText: TextLoader = async (path) => {
  const response = await fetch(path)
  if (!response.ok) throw new Error(`Could not load ${path} (${String(response.status)}).`)
  return response.text()
}

function messageOf(problem: unknown): string {
  return problem instanceof Error ? problem.message : 'Something went wrong while loading.'
}

export async function loadIndex(load: TextLoader, dir: string): Promise<Parsed<{ index: DataIndex; specs: CaseSpec[] }>> {
  try {
    let data: unknown
    try {
      data = JSON.parse(await load(`${dir}/index.json`))
    } catch (problem) {
      if (problem instanceof SyntaxError) return { ok: false, error: 'data/index.json is not valid JSON.' }
      throw problem
    }
    const index = parseIndex(data)
    if (!index.ok) return index
    const specs = parseCaseSpecs(await load(`${dir}/${index.value.casesFile}`))
    if (!specs.ok) return specs
    return { ok: true, value: { index: index.value, specs: specs.value } }
  } catch (problem) {
    return { ok: false, error: messageOf(problem) }
  }
}

export async function loadRun(load: TextLoader, dir: string, file: string): Promise<Parsed<EvalRun>> {
  try {
    const result = parseRunText(await load(`${dir}/${file}`))
    return result.ok ? result : { ok: false, error: `${file}: ${result.error}` }
  } catch (problem) {
    return { ok: false, error: messageOf(problem) }
  }
}
