import { useState } from 'react'
import { CategoryEditor } from '../components/CategoryEditor'
import { Dialog } from '../components/Dialog'
import { newId, type Category, type Course } from '../lib/model'
import { useStore } from '../lib/store'

/** Kategorien und Gewichtung eines Kurses, direkt über der Notentabelle erreichbar. */
export function CategoryDialog({ course, addNew, onClose }: { course: Course; addNew?: boolean; onClose: () => void }) {
  const setCategories = useStore((s) => s.setCategories)
  // Mit „+ Kategorie“ geöffnet: gleich eine neue Zeile zum Eintippen anhängen
  const [list, setCats] = useState<Category[]>(() => {
    if (!addNew) return course.categories
    const sum = course.categories.reduce((a, c) => a + c.weight, 0)
    return [...course.categories, { id: newId(), name: 'Neue Kategorie', weight: Math.max(0, 100 - sum) }]
  })
  const used = (id: string) => course.assessments.filter((a) => a.categoryId === id).length
  const removedUsed = course.categories.filter((c) => !list.some((x) => x.id === c.id) && used(c.id) > 0)

  return (
    <Dialog
      title="Kategorien und Gewichtung"
      onClose={onClose}
      footer={
        <>
          <span className="spacer" />
          <button className="secondary" onClick={onClose}>
            Abbrechen
          </button>
          <button
            className="primary"
            disabled={!list.some((c) => c.name.trim())}
            onClick={() => {
              setCategories(
                course.id,
                list.filter((c) => c.name.trim()).map((c) => ({ ...c, name: c.name.trim() })),
              )
              onClose()
            }}
          >
            Speichern
          </button>
        </>
      }
    >
      <p className="hint">
        Lege fest, aus welchen Teilen sich die Note zusammensetzt, z. B. Klausuren, Tests, Mündlich, Referate. Jede Leistung
        gehört zu einer Kategorie; innerhalb einer Kategorie zählt ihr Faktor.
      </p>
      <CategoryEditor cats={list} onChange={setCats} focusNew={!!addNew} />
      {removedUsed.length > 0 && (
        <p className="warn-msg">
          {removedUsed.map((c) => `„${c.name}“ (${used(c.id)} Leistungen)`).join(', ')} wird entfernt. Diese Leistungen zählen dann zu
          „{list.find((c) => c.name.trim())?.name}“.
        </p>
      )}
    </Dialog>
  )
}
