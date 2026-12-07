import { useLiveQuery } from 'dexie-react-hooks'
import { getMeta } from '../../db/meta'
import { CategorySection } from './CategorySection'
import { DataSection } from './DataSection'
import { ProbeSection } from './ProbeSection'
import { StorageStatus } from './StorageStatus'

/** Composes the section files only; each task owns its own section file. */
export function SettingsScreen() {
  const meta = useLiveQuery(() => getMeta(), [])
  const persisted = meta ? meta.persisted : undefined
  return (
    <section>
      <h1>ตั้งค่า</h1>
      <StorageStatus persisted={persisted} />
      <CategorySection />
      <DataSection />
      <ProbeSection persisted={persisted} />
    </section>
  )
}
