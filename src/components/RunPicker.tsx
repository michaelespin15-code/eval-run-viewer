import { useId, useState } from 'react'
import type { RunListing } from '../lib/types'

interface SlotProps {
  slot: 'A' | 'B'
  value: string
  listings: RunListing[]
  onPick: (id: string) => void
  onFile: (file: File) => Promise<void>
}

function Slot({ slot, value, listings, onPick, onFile }: SlotProps) {
  const selectId = useId()
  const fileId = useId()
  const [fileKey, setFileKey] = useState(0)
  const chosen = listings.find((item) => item.id === value)
  return (
    <div className="slot">
      <label htmlFor={selectId}>Run {slot}</label>
      <select id={selectId} value={value} onChange={(event) => { onPick(event.target.value) }}>
        {listings.map((item) => (
          <option key={item.id} value={item.id}>{item.label}</option>
        ))}
      </select>
      {chosen && chosen.note !== '' ? <p className="note">{chosen.note}</p> : null}
      <label htmlFor={fileId} className="file-label">Or open a results.json from your computer as run {slot}</label>
      <input
        key={fileKey}
        id={fileId}
        type="file"
        accept=".json,application/json"
        onChange={(event) => {
          const file = event.target.files?.[0]
          if (!file) return
          void onFile(file).then(() => { setFileKey((key) => key + 1) })
        }}
      />
    </div>
  )
}

interface Props {
  a: string
  b: string
  listings: RunListing[]
  onPick: (slot: 'A' | 'B', id: string) => void
  onFile: (slot: 'A' | 'B', file: File) => Promise<void>
}

export function RunPicker({ a, b, listings, onPick, onFile }: Props) {
  return (
    <div className="pickers">
      <Slot slot="A" value={a} listings={listings} onPick={(id) => { onPick('A', id) }} onFile={(file) => onFile('A', file)} />
      <Slot slot="B" value={b} listings={listings} onPick={(id) => { onPick('B', id) }} onFile={(file) => onFile('B', file)} />
    </div>
  )
}
