import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react'
import { commissionBreakdown, createDemoState, STORAGE_KEY } from '../data/demoState'
import { DEMO_ADMIN_PASSWORD, DEMO_ADMIN_USERNAME } from '../data/adminConfig'

const DemoContext = createContext(null)
const awaitingCollectionStatuses = ['Unpaid', 'Payment Submitted', 'Awaiting Booth Verification', 'Payment Rejected']

function loadDemoState() {
  try {
    const saved = localStorage.getItem(STORAGE_KEY)
    if (!saved) return { state: createDemoState(), error: '' }
    const parsed = JSON.parse(saved)
    const initial = createDemoState()
    const reservations = (parsed.reservations || []).map((reservation) => {
      const commissionPercent = reservation.commissionPercent ?? initial.settings.commissionPercent
      const awaitingCollection = awaitingCollectionStatuses.includes(reservation.paymentStatus)
      return {
        ...reservation,
        depositStatus: awaitingCollection && (!reservation.depositStatus || reservation.depositStatus === 'Held')
          ? 'Awaiting Collection'
          : reservation.depositStatus,
        rentalFeeStatus: awaitingCollection && (!reservation.rentalFeeStatus || reservation.rentalFeeStatus === 'Held')
          ? 'Awaiting Collection'
          : reservation.rentalFeeStatus,
        commissionPercent,
        ...commissionBreakdown(reservation.rentalFee || 0, commissionPercent),
      }
    })
    const transactions = (parsed.transactions || initial.transactions).map((transaction) => {
      const reservation = reservations.find((entry) => entry.id === transaction.reservationId)
      if (!reservation) return transaction
      const awaitingCollection = awaitingCollectionStatuses.includes(transaction.status)
      return {
        ...transaction,
        rentalFee: transaction.rentalFee ?? reservation.rentalFee,
        deposit: transaction.deposit ?? reservation.deposit,
        rentalFeeStatus: awaitingCollection && (!transaction.rentalFeeStatus || transaction.rentalFeeStatus === 'Held')
          ? 'Awaiting Collection'
          : transaction.rentalFeeStatus ?? reservation.rentalFeeStatus,
        depositStatus: awaitingCollection && (!transaction.depositStatus || transaction.depositStatus === 'Held')
          ? 'Awaiting Collection'
          : transaction.depositStatus ?? reservation.depositStatus,
        platformCommission: transaction.platformCommission ?? reservation.platformCommission,
        ownerEarnings: transaction.ownerEarnings ?? reservation.ownerEarnings,
      }
    })
    return {
      state: {
        ...initial,
        ...parsed,
        reservations,
        transactions,
        expenses: parsed.expenses || [],
        settings: { ...initial.settings, ...parsed.settings },
        adminSession: parsed.adminSession || null,
      },
      error: '',
    }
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

  const loginAdmin = useCallback((username, password) => {
    if (username !== DEMO_ADMIN_USERNAME || password !== DEMO_ADMIN_PASSWORD) return false
    const adminSession = { username: DEMO_ADMIN_USERNAME, authenticatedAt: new Date().toISOString() }
    setState((previous) => ({
      ...previous,
      adminSession,
      activity: [{
        id: `ACT-${Date.now()}`,
        actor: DEMO_ADMIN_USERNAME,
        action: 'Admin login',
        referenceId: 'admin',
        description: 'Demo administrator signed in.',
        timestamp: new Date().toISOString(),
      }, ...previous.activity],
    }))
    return true
  }, [])

  const logoutAdmin = useCallback(() => {
    setState((previous) => ({
      ...previous,
      adminSession: null,
    }))
  }, [])

  const updateAdminState = useCallback((updater) => {
    if (!state.adminSession) return false
    setState((previous) => {
      if (!previous.adminSession) return previous
      const next = typeof updater === 'function' ? updater(previous) : updater
      if (next.activity === previous.activity || !next.activity?.length || next.activity[0].actor) return next
      return {
        ...next,
        activity: [{ ...next.activity[0], actor: previous.adminSession.username }, ...next.activity.slice(1)],
      }
    })
    return true
  }, [state.adminSession])

  const resetDemo = useCallback(() => {
    if (!state.adminSession) return false
    const fresh = createDemoState()
    fresh.adminSession = state.adminSession
    try {
      localStorage.removeItem('ctrl-rent-custom')
      localStorage.removeItem('ctrl-rent-reservations')
      localStorage.setItem(STORAGE_KEY, JSON.stringify(fresh))
    } catch (error) {
      console.error('Unable to reset persisted demo data.', error)
      setStorageError('Demo data was reset for this page session but could not be saved to browser storage.')
    }
    setState(fresh)
    return true
  }, [state.adminSession])

  const value = useMemo(() => ({
    state,
    setState,
    resetDemo,
    loginAdmin,
    logoutAdmin,
    updateAdminState,
    storageError,
  }), [state, resetDemo, loginAdmin, logoutAdmin, updateAdminState, storageError])

  return <DemoContext.Provider value={value}>{children}</DemoContext.Provider>
}

export function useDemo() {
  const context = useContext(DemoContext)
  if (!context) throw new Error('useDemo must be used within DemoProvider.')
  return context
}
