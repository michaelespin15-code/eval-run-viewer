interface Props {
  turns: string[]
  replies: string[]
}

export function Transcript({ turns, replies }: Props) {
  const length = Math.max(turns.length, replies.length)
  const lines: { who: 'Caller' | 'Agent'; text: string; key: string }[] = []
  for (let i = 0; i < length; i += 1) {
    const turn = turns[i]
    const reply = replies[i]
    if (turn !== undefined) lines.push({ who: 'Caller', text: turn, key: `c${String(i)}` })
    if (reply !== undefined) lines.push({ who: 'Agent', text: reply, key: `a${String(i)}` })
  }
  if (lines.length === 0) return <p className="note">No conversation was saved for this repeat.</p>
  return (
    <ol className="transcript" aria-label="Conversation">
      {lines.map((line) => (
        <li key={line.key} className={line.who === 'Caller' ? 'line caller' : 'line agent'}>
          <span className="who">{line.who}</span>
          <p>{line.text}</p>
        </li>
      ))}
    </ol>
  )
}
