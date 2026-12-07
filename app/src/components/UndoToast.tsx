import { useEffect, useState } from 'react'
import { useStore } from '../lib/store'

/** Rückgängig-Knopf nach jeder Eingabe statt Bestätigungsdialogen (B8). */
export function UndoToast() {
  const label = useStore((s) => s.undoLabel)
  const data = useStore((s) => s.undoData)
  const undo = useStore((s) => s.undo)
  const [visible, setVisible] = useState(false)
  useEffect(() => {
    if (!data) return setVisible(false)
    setVisible(true)
    const t = setTimeout(() => setVisible(false), /lösch|entfernt|ersetzt|wiederhergestellt/i.test(label ?? '') ? 12000 : 6000)
    return () => clearTimeout(t)
  }, [data, label])
  if (!visible || !label) return null
  return (
    <div className="toast" role="status">
      <span>{label}</span>
      <button onClick={undo}>Rückgängig</button>
    </div>
  )
}
