import { createContext, useContext, useEffect, useMemo, useState } from 'react'
import { createDemoState, STORAGE_KEY } from '../data/demoState'

const DemoContext = createContext(null)

function loadDemoState() {
  try {
    const saved = localStorage.getItem(STORAGE_KEY)
    if (!saved) return { state: createDemoState(), error: '' }
    return { state: JSON.parse(saved), error: '' }
  } catch (error) {
    console.error('Unable to load saved demo data.', error)
    return {
      state: createDemoState(),
      error: 'Saved demo data could not be read. The page is using fresh sample data; reset demo data to clear the invalid saved copy.',
    }
  }
}

export function DemoProvider({ children }) {
  const [loaded] = useState(loadDemoState)
  const [state, setState] = useState(loaded.state)
  const [storageError, setStorageError] = useState(loaded.error)

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state))
      setStorageError('')
    } catch (error) {
      console.error('Unable to save demo data.', error)
      setStorageError('Browser storage is unavailable. Changes will only last for this page session.')
    }
  }, [state])

  const resetDemo = () => {
    const fresh = createDemoState()
    try {
      localStorage.removeItem('ctrl-rent-custom')
      localStorage.removeItem('ctrl-rent-reservations')
      localStorage.setItem(STORAGE_KEY, JSON.stringify(fresh))
    } catch (error) {
      console.error('Unable to reset persisted demo data.', error)
      setStorageError('Demo data was reset for this page session but could not be saved to browser storage.')
    }
    setState(fresh)
  }

  const value = useMemo(() => ({
    state,
    setState,
    resetDemo,
    storageError,
  }), [state, storageError])

  return <DemoContext.Provider value={value}>{children}</DemoContext.Provider>
}

export function useDemo() {
  const context = useContext(DemoContext)
  if (!context) throw new Error('useDemo must be used within DemoProvider.')
  return context
}
