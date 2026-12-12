import { describe, expect, it, vi } from 'vitest'

vi.mock('./storage', () => ({ loadData: async () => null, saveData: async () => {} }))
const { nextTerm, useStore } = await import('./store')

describe('Halbjahreswechsel und Archiv (F3, F22)', () => {
  it('berechnet das nächste Halbjahr', () => {
    expect(nextTerm('2026/27', 1)).toEqual({ schoolYear: '2026/27', term: 2 })
    expect(nextTerm('2026/27', 2)).toEqual({ schoolYear: '2027/28', term: 1 })
  })
  it('übernimmt Schüler und Struktur ohne Noten und archiviert den alten Kurs', () => {
    const st = useStore.getState()
    const id = st.addCourse({ name: 'D1', subject: 'Deutsch', schoolYear: '2026/27', term: 2 }, [{ lastName: 'Adler', firstName: 'Anna' }])
    let c = useStore.getState().data.courses.find((x) => x.id === id)!
    const aId = st.addAssessment(id, { title: 'Klausur 1', type: 'Klausur', categoryId: c.categories[0].id, date: '2027-03-01', factor: 2 })
    st.quickOral(id, c.students[0].id, 9.5)
    st.setGrade(id, aId, c.students[0].id, 12)
    const nid = st.copyCourse(id, { name: 'D1', schoolYear: '2027/28', term: 1, withStudents: true, withAssessments: true, archiveSource: true })
    const n = useStore.getState().data.courses.find((x) => x.id === nid)!
    c = useStore.getState().data.courses.find((x) => x.id === id)!
    expect(c.archived).toBe(true)
    expect(n.students.map((s) => s.lastName)).toEqual(['Adler'])
    expect(n.assessments.map((a) => a.title)).toEqual(['Klausur 1'])
    expect(n.categories.map((x) => x.id)).not.toContain(c.categories[0].id)
    expect(n.assessments[0].categoryId).toBe(n.categories[0].id)
    expect(n.grades).toEqual({})
    // Archiv ist nur lesbar
    st.setGrade(id, aId, c.students[0].id, 3)
    expect(useStore.getState().data.courses.find((x) => x.id === id)!.grades[aId][c.students[0].id].points).toBe(12)
    st.setArchived(id, false)
    st.setGrade(id, aId, c.students[0].id, 3)
    expect(useStore.getState().data.courses.find((x) => x.id === id)!.grades[aId][c.students[0].id].points).toBe(3)
  })
})

describe('Klausur mit Aufgabenpunkten (F8)', () => {
  it('berechnet die Note über den Notenschlüssel und rechnet bei Änderungen neu', () => {
    const st = useStore.getState()
    const id = st.addCourse({ name: 'M2', subject: 'Mathe', schoolYear: '2026/27', term: 1 }, [{ lastName: 'Berg', firstName: 'Ben' }])
    const get = () => useStore.getState().data.courses.find((x) => x.id === id)!
    const sid = get().students[0].id
    const aId = st.addAssessment(id, {
      title: 'Klausur 1', type: 'Klausur', categoryId: get().categories[0].id, date: '2026-10-01', factor: 2,
      tasks: [{ id: 't1', name: 'A1', max: 20 }, { id: 't2', name: 'A2', max: 30 }],
    })
    st.setTaskPoints(id, aId, sid, 't1', 15)
    // 15 von 50 = 30 % → 2 Punkte (ab 27 %)
    expect(get().grades[aId][sid].points).toBe(2)
    st.setTaskPoints(id, aId, sid, 't2', 21.5)
    // 36,5 von 50 = 73 % → 10 Punkte
    expect(get().grades[aId][sid].points).toBe(10)
    // Höchstpunktzahl geändert → neu berechnet: 36,5 von 40 = 91,25 % → 14
    st.updateAssessment(id, aId, { tasks: [{ id: 't1', name: 'A1', max: 20 }, { id: 't2', name: 'A2', max: 20 }] })
    expect(get().grades[aId][sid].points).toBe(14)
    // Notenschlüssel geändert → neu berechnet
    const key = [...get().gradingKey]
    key[14] = 95
    st.updateCourse(id, { gradingKey: key })
    expect(get().grades[aId][sid].points).toBe(13)
    st.setTaskPoints(id, aId, sid, 't1', null)
    st.setTaskPoints(id, aId, sid, 't2', null)
    expect(get().grades[aId][sid].points).toBeNull()
  })
})

describe('Mündliche Schnellnoten', () => {
  it('zwei Noten am selben Tag zählen beide', async () => {
    const { totalAverage } = await import('./calc')
    const st = useStore.getState()
    const id = st.addCourse({ name: 'M1', subject: 'Mathe', schoolYear: '2026/27', term: 1 }, [
      { lastName: 'Adler', firstName: 'Anna' },
      { lastName: 'Berg', firstName: 'Ben' },
    ])
    const c0 = useStore.getState().data.courses.find((x) => x.id === id)!
    const [a, b] = c0.students
    st.quickOral(id, a.id, 12)
    st.quickOral(id, b.id, 6)
    st.quickOral(id, a.id, 9)
    const c = useStore.getState().data.courses.find((x) => x.id === id)!
    const oral = c.assessments.filter((x) => x.type === 'Mündlich')
    expect(oral).toHaveLength(2) // Ben steht mit in der ersten Spalte, Annas zweite Note in einer neuen
    expect(oral[1].title).toMatch(/^Mündl\. \d\d\.\d\d\. \(2\)$/)
    expect(oral.map((x) => c.grades[x.id]?.[a.id]?.points)).toEqual([12, 9])
    expect(totalAverage(c, a.id)).toBe(10.5)
    expect(totalAverage(c, b.id)).toBe(6)
  })
})

describe('Notensystem wechseln', () => {
  it('rechnet Noten und Schlüssel beim Wechsel zu Viertelnoten um', () => {
    const st = useStore.getState()
    const id = st.addCourse({ name: 'E1', subject: 'Englisch', schoolYear: '2026/27', term: 1, system: 'noten' }, [{ lastName: 'Adler', firstName: 'Anna' }])
    const c0 = useStore.getState().data.courses.find((x) => x.id === id)!
    const aId = st.addAssessment(id, { title: 'Test', type: 'Test', categoryId: c0.categories[0].id, date: '2026-10-01', factor: 1 })
    st.setGrade(id, aId, c0.students[0].id, 9.5) // Note 2,5
    st.setOverride(id, c0.students[0].id, { points: 11, reason: 'x' }) // Note 2
    st.updateCourse(id, { system: 'viertel' })
    const c = useStore.getState().data.courses.find((x) => x.id === id)!
    expect(c.grades[aId][c0.students[0].id].points).toBe(10.5) // 2-3
    expect(c.overrides[c0.students[0].id].points).toBe(12) // 2
    expect(c.gradingKey).toHaveLength(21)
    const v = st.addCourse({ name: 'E2', subject: 'Englisch', schoolYear: '2026/27', term: 1, system: 'viertel' }, [])
    expect(useStore.getState().data.courses.find((x) => x.id === v)!.gradingKey).toHaveLength(21)
  })
})
