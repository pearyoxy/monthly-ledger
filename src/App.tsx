import { useEffect, useState } from 'react'
import { StandaloneBanner } from './ui/StandaloneBanner'
import { TabBar, type TabId } from './ui/TabBar'
import { UpdatePrompt } from './ui/UpdatePrompt'
import { EntriesScreen } from './ui/entries/EntriesScreen'
import { SettingsScreen } from './ui/settings/SettingsScreen'
import { SummaryScreen } from './ui/summary/SummaryScreen'

const TAB_IDS: readonly TabId[] = ['entries', 'summary', 'settings']

/** Hash routes only (GitHub Pages has no server rewrites). Unknown hash -> entries. */
function tabFromHash(hash: string): TabId {
  const id = hash.replace(/^#\/?/, '')
  return (TAB_IDS as readonly string[]).includes(id) ? (id as TabId) : 'entries'
}

export function App() {
  const [tab, setTab] = useState<TabId>(() => tabFromHash(window.location.hash))

  useEffect(() => {
    const onHashChange = () => setTab(tabFromHash(window.location.hash))
    window.addEventListener('hashchange', onHashChange)
    return () => window.removeEventListener('hashchange', onHashChange)
  }, [])

  const select = (id: TabId) => {
    window.location.hash = `#/${id}`
    setTab(id)
  }

  return (
    <div className="app">
      <StandaloneBanner />
      <UpdatePrompt />
      <main className="screen">
        {tab === 'entries' && <EntriesScreen />}
        {tab === 'summary' && <SummaryScreen />}
        {tab === 'settings' && <SettingsScreen />}
      </main>
      <TabBar active={tab} onSelect={select} />
    </div>
  )
}
