import { useStore } from '../lib/store'

/** App-Einstellungen: Darstellung (B10, B11). Sicherheit, Backup, Export und Sync folgen. */
export function SettingsView() {
  const settings = useStore((s) => s.data.settings)
  const update = useStore((s) => s.updateSettings)
  return (
    <div className="settings-view">
      <h1>Einstellungen</h1>
      <section className="card">
        <h3>Darstellung</h3>
        <label>
          Farbschema
          <select value={settings.theme} onChange={(e) => update({ theme: e.target.value as typeof settings.theme })}>
            <option value="system">wie das Gerät</option>
            <option value="hell">hell</option>
            <option value="dunkel">dunkel</option>
          </select>
        </label>
        <label className="check">
          <input type="checkbox" checked={settings.colorCoding} onChange={(e) => update({ colorCoding: e.target.checked })} />
          Noten farbig markieren (ab 10 Punkten grün, 5–9 gelb, unter 5 rot)
        </label>
      </section>
      <section className="card">
        <h3>Deine Daten</h3>
        <p className="hint">
          Alle Daten bleiben auf diesem Gerät. Es gibt kein Konto, keine Werbung und keine Tracker.
        </p>
      </section>
    </div>
  )
}
