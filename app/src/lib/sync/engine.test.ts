import { expect, it, vi } from 'vitest'

// Speicher auf dem Server und auf dem Gerät nur im Arbeitsspeicher
const remote = vi.hoisted(() => ({ text: null as string | null, etag: 0 }))
vi.mock('./webdav', async (orig) => ({
  ...(await orig<typeof import('./webdav')>()),
  makeFolder: async () => {},
  getFile: async () => (remote.text === null ? null : { text: remote.text, etag: String(remote.etag) }),
  putFile: async (_c: unknown, _u: string, text: string) => {
    remote.text = text
    remote.etag++
  },
}))
vi.mock('../storage', () => ({
  loadData: async () => null,
  saveData: async () => {},
  getSecret: async () => null,
  putSecret: async () => {},
  deleteSecret: async () => {},
}))
const { useStore } = await import('../store')
const { connect, syncNow } = await import('./engine')

it('eine reine Umsortierung bleibt nach mehreren Abgleichen erhalten', async () => {
  const st = useStore.getState()
  const id = st.addCourse({ name: 'M1', subject: '', schoolYear: '2026/27', term: 1 }, [
    { lastName: 'Adler', firstName: 'Anna' },
    { lastName: 'Berg', firstName: 'Ben' },
  ])
  const add = (title: string) => st.addAssessment(id, { title, type: 'Test', categoryId: '', date: '2026-10-01', factor: 1 })
  add('A')
  add('B')
  const course = () => useStore.getState().data.courses[0]
  expect(await connect({ url: 'https://x', user: 'u', password: 'p', syncPassword: 'geheim123' })).toBeNull()

  st.moveAssessment(id, 0, 1)
  st.updateStudentList(id, { sort: 'manual', order: course().students.map((s) => s.id).reverse() })
  const uploads = remote.etag
  await syncNow()
  expect(remote.etag).toBe(uploads + 1)
  await syncNow()
  await syncNow()
  expect(course().assessments.map((a) => a.title)).toEqual(['B', 'A'])
  expect(course().students.map((s) => s.lastName)).toEqual(['Berg', 'Adler'])
  expect(remote.etag).toBe(uploads + 1) // ohne Änderung wird nichts hochgeladen
})
