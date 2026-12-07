import type { ParsedName } from './importStudents'
import { useStore } from './store'

const NAMES: ParsedName[] = [
  ['Albrecht', 'Lena'], ['Bauer', 'Jonas'], ['Çelik', 'Elif'], ['Dietrich', 'Paul'], ['Engel', 'Mia'],
  ['Fischer', 'Noah'], ['Günther', 'Hannah'], ['Hoffmann', 'Luca'], ['Ivanova', 'Sofia'], ['Jung', 'Felix'],
  ['Keller', 'Emma'], ['Lorenz', 'Ben'], ['Maier', 'Clara'], ['Nowak', 'David'], ['Öztürk', 'Leonie'],
  ['Peters', 'Tim'], ['Richter', 'Marie'], ['Schulz', 'Elias'],
].map(([lastName, firstName]) => ({ lastName, firstName }))

/** Legt einen Beispielkurs mit Noten an, zum Ausprobieren. */
export function createDemoCourse(): string {
  const st = useStore.getState()
  const id = st.addCourse({ name: 'M1 (Beispiel)', subject: 'Mathematik', schoolYear: '2026/27', term: 1 }, NAMES)
  const c = useStore.getState().data.courses.find((x) => x.id === id)!
  const [schr, muendl] = c.categories
  const defs = [
    { title: 'Klausur 1', type: 'Klausur' as const, categoryId: schr.id, date: '2026-10-08', factor: 2 },
    { title: 'Test Ableitungen', type: 'Test' as const, categoryId: schr.id, date: '2026-11-05', factor: 1 },
    { title: 'Mündlich Okt.', type: 'Mündlich' as const, categoryId: muendl.id, date: '2026-10-31', factor: 1 },
    { title: 'GFS', type: 'GFS/Referat' as const, categoryId: muendl.id, date: '2026-11-20', factor: 1 },
  ]
  let seed = 7
  const rnd = () => ((seed = (seed * 9301 + 49297) % 233280) / 233280)
  for (const d of defs) {
    const aId = useStore.getState().addAssessment(id, d)
    const course = useStore.getState().data.courses.find((x) => x.id === id)!
    course.students.forEach((s, i) => {
      if (d.type === 'GFS/Referat' && i % 3 !== 0) return
      const base = 4 + ((i * 5) % 11)
      const p = Math.max(0, Math.min(15, Math.round(base + (rnd() - 0.5) * 5)))
      useStore.getState().setGrade(id, aId, s.id, p)
    })
  }
  useStore.setState({ undoData: null, undoLabel: null })
  return id
}
