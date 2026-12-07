import { useRef, type ReactNode } from 'react'

export default function SortableList<T extends { id: number }>({ rows, enabled, onOrder, render }: {
  rows: T[]
  enabled: boolean
  onOrder: (ids: number[], expected: number[]) => void
  render: (row: T) => ReactNode
}) {
  const dragged = useRef<number | null>(null)
  function move(from: number, to: number) {
    if (!enabled || from < 0 || to < 0 || to >= rows.length || from === to) return
    const expected = rows.map((row) => row.id)
    const ids = [...expected]
    ids.splice(to, 0, ...ids.splice(from, 1))
    onOrder(ids, expected)
  }

  return <ol>
    {rows.map((row, index) => <li key={row.id}
      onDragOver={(event) => {
        if (enabled && dragged.current !== null) {
          event.preventDefault()
          event.stopPropagation()
        }
      }}
      onDrop={(event) => {
        if (dragged.current === null) return
        event.preventDefault()
        event.stopPropagation()
        move(rows.findIndex((entry) => entry.id === dragged.current), index)
        dragged.current = null
      }}>
      {enabled && rows.length > 1 && <div>
        <span draggable onDragStart={(event) => {
          dragged.current = row.id
          event.dataTransfer.setData('text/plain', String(row.id))
          event.dataTransfer.effectAllowed = 'move'
        }} onDragEnd={() => { dragged.current = null }}>Arrastar</span>{' '}
        <button disabled={index === 0} onClick={() => move(index, index - 1)}>Subir</button>{' '}
        <button disabled={index === rows.length - 1} onClick={() => move(index, index + 1)}>Descer</button>
      </div>}
      {render(row)}
    </li>)}
  </ol>
}
