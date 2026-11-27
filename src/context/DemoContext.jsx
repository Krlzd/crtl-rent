import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react'
import {
  commissionBreakdown,
  createDemoState,
  normalizeOwnershipType,
  OWNERSHIP_TYPES,
  STORAGE_KEY,
} from '../data/demoState'
import { DEMO_ADMIN_PASSWORD, DEMO_ADMIN_USERNAME } from '../data/adminConfig'

const DemoContext = createContext(null)
const awaitingCollectionStatuses = ['Unpaid', 'Payment Submitted', 'Awaiting Booth Verification', 'Payment Rejected']

function loadDemoState() {
  try {
    const saved = localStorage.getItem(STORAGE_KEY)
    if (!saved) return { state: createDemoState(), error: '' }
    const parsed = JSON.parse(saved)
    const initial = createDemoState()
    const storedEquipment = new Map((parsed.equipment || []).map((item) => [item.id, item]))
    const equipment = initial.equipment.map((item) => ({ ...item, ...storedEquipment.get(item.id) }))
    const knownEquipmentIds = new Set(equipment.map((item) => item.id))
    for (const item of parsed.equipment || []) {
      if (!knownEquipmentIds.has(item.id)) equipment.push(item)
    }
    const normalizedEquipment = equipment.map((item) => {
      const ownershipType = normalizeOwnershipType(item.ownershipType, item.source)
      const ownerId = ownershipType === OWNERSHIP_TYPES.COMPANY
        ? 'ctrl-rent'
        : item.ownerId
      const ownerName = ownershipType === OWNERSHIP_TYPES.COMPANY
        ? 'CTRL + RENT'
        : item.ownerName || item.owner?.name || ''
      return {
        ...item,
        ownerId,
        ownerName,
        owner: { ...item.owner, name: ownerName },
        ownershipType,
        source: ownershipType === OWNERSHIP_TYPES.COMPANY
          ? 'organization'
          : ownershipType === OWNERSHIP_TYPES.STAFF ? 'staff' : 'student',
      }
    })
    const usersById = new Map(initial.users.map((user) => [user.id, user]))
    for (const user of parsed.users || []) usersById.set(user.id, user)
    const users = [...usersById.values()]
    const settings = { ...initial.settings, ...parsed.settings }
    if (settings.commissionPercent === 10) settings.commissionPercent = initial.settings.commissionPercent
    const savedReservations = parsed.reservations || []
    const savedReservationIds = new Set(savedReservations.map((reservation) => reservation.id))
    const addedSampleReservations = initial.reservations.filter((reservation) =>
      reservation.id.startsWith('CTR-SAMPLE-') && !savedReservationIds.has(reservation.id)
    )
    const reservations = [...addedSampleReservations, ...savedReservations].map((reservation) => {
      const equipmentItem = normalizedEquipment.find((item) => item.id === reservation.equipmentId)
      const ownershipType = normalizeOwnershipType(reservation.ownershipType ?? equipmentItem?.ownershipType, equipmentItem?.source)
      const ownerId = ownershipType === OWNERSHIP_TYPES.COMPANY
        ? 'ctrl-rent'
        : reservation.ownerId ?? equipmentItem?.ownerId
      const ownerName = ownershipType === OWNERSHIP_TYPES.COMPANY
        ? 'CTRL + RENT'
        : reservation.ownerName || equipmentItem?.ownerName || users.find((user) => user.id === ownerId)?.name
      const rateWasLegacyDefault = reservation.commissionPercent === 10 && reservation.reservationStatus !== 'Completed'
      const commissionPercent = ownershipType === OWNERSHIP_TYPES.PEER
        ? rateWasLegacyDefault ? settings.commissionPercent : reservation.commissionPercent ?? settings.commissionPercent
        : 0
      const awaitingCollection = awaitingCollectionStatuses.includes(reservation.paymentStatus)
      const breakdown = commissionBreakdown(reservation.rentalFee || 0, commissionPercent, ownershipType)
      return {
        ...reservation,
        ownerId,
        ownerName,
        ownershipType,
        depositStatus: awaitingCollection && (!reservation.depositStatus || reservation.depositStatus === 'Held')
          ? 'Awaiting Collection'
          : reservation.depositStatus,
        commissionPercent: breakdown.commissionPercent,
        commissionAmount: ownershipType === OWNERSHIP_TYPES.PEER
          ? rateWasLegacyDefault ? breakdown.commissionAmount : reservation.commissionAmount ?? reservation.platformCommission ?? breakdown.commissionAmount
          : 0,
        platformCommission: ownershipType === OWNERSHIP_TYPES.PEER
          ? rateWasLegacyDefault ? breakdown.platformCommission : reservation.platformCommission ?? reservation.commissionAmount ?? breakdown.platformCommission
          : 0,
        commissionApplicable: breakdown.commissionApplicable,
        ownerEarnings: ownershipType === OWNERSHIP_TYPES.COMPANY
          ? 0
          : rateWasLegacyDefault ? breakdown.ownerEarnings : reservation.ownerEarnings ?? breakdown.ownerEarnings,
        staffOwnerEarnings: ownershipType === OWNERSHIP_TYPES.STAFF
          ? reservation.staffOwnerEarnings ?? breakdown.staffOwnerEarnings
          : 0,
        companyOwnedRevenue: ownershipType === OWNERSHIP_TYPES.COMPANY
          ? Number(reservation.rentalFee || 0)
          : 0,
        transactionStatus: reservation.transactionStatus || (reservation.reservationStatus === 'Completed' ? 'Completed' : 'Pending'),
        payoutStatus: ownershipType === OWNERSHIP_TYPES.COMPANY
          ? 'Not Applicable'
          : reservation.payoutStatus || (reservation.rentalFeeStatus === 'Released to Equipment Owner' ? 'Paid' : 'Pending'),
        rentalFeeStatus: ownershipType === OWNERSHIP_TYPES.COMPANY
          ? 'Not Applicable'
          : awaitingCollection && (!reservation.rentalFeeStatus || reservation.rentalFeeStatus === 'Held')
            ? 'Awaiting Collection'
            : reservation.rentalFeeStatus,
      }
    })
    const savedTransactions = parsed.transactions || []
    const savedTransactionIds = new Set(savedTransactions.map((transaction) => transaction.id))
    const addedSampleTransactions = initial.transactions.filter((transaction) =>
      transaction.id.startsWith('TXN-SAMPLE-') && !savedTransactionIds.has(transaction.id)
    )
    const transactions = [...addedSampleTransactions, ...savedTransactions].map((transaction) => {
      const reservation = reservations.find((entry) => entry.id === transaction.reservationId)
      if (!reservation) return transaction
      const awaitingCollection = awaitingCollectionStatuses.includes(transaction.status)
      const ownershipType = normalizeOwnershipType(transaction.ownershipType ?? reservation.ownershipType)
      const rateWasLegacyDefault = transaction.commissionPercent === 10 && reservation.reservationStatus !== 'Completed'
      const commissionPercent = ownershipType === OWNERSHIP_TYPES.PEER
        ? rateWasLegacyDefault ? reservation.commissionPercent : transaction.commissionPercent ?? reservation.commissionPercent ?? settings.commissionPercent
        : 0
      const breakdown = commissionBreakdown(
        transaction.rentalFee ?? reservation.rentalFee,
        commissionPercent,
        ownershipType
      )
      const rawPaymentStatus = transaction.paymentStatus ?? transaction.status
      const paymentStatus = ['Refund Pending', 'Refunded'].includes(rawPaymentStatus)
        ? 'Held by CTRL + RENT'
        : rawPaymentStatus
      return {
        ...transaction,
        rentalFee: transaction.rentalFee ?? reservation.rentalFee,
        deposit: transaction.deposit ?? reservation.deposit,
        equipmentName: transaction.equipmentName ?? reservation.equipmentName,
        equipmentCode: transaction.equipmentCode ?? reservation.equipmentCode,
        ownershipType,
        ownerId: ownershipType === OWNERSHIP_TYPES.COMPANY ? 'ctrl-rent' : transaction.ownerId ?? reservation.ownerId,
        ownerName: ownershipType === OWNERSHIP_TYPES.COMPANY ? 'CTRL + RENT' : transaction.ownerName ?? reservation.ownerName,
        equipmentOwnerId: ownershipType === OWNERSHIP_TYPES.COMPANY ? 'ctrl-rent' : transaction.equipmentOwnerId ?? transaction.ownerId ?? reservation.ownerId,
        equipmentOwnerName: ownershipType === OWNERSHIP_TYPES.COMPANY ? 'CTRL + RENT' : transaction.equipmentOwnerName ?? transaction.ownerName ?? reservation.ownerName,
        commissionPercent: breakdown.commissionPercent,
        commissionAmount: ownershipType === OWNERSHIP_TYPES.PEER
          ? rateWasLegacyDefault ? breakdown.commissionAmount : transaction.commissionAmount ?? transaction.platformCommission ?? reservation.commissionAmount ?? breakdown.commissionAmount
          : 0,
        platformCommission: ownershipType === OWNERSHIP_TYPES.PEER
          ? rateWasLegacyDefault ? breakdown.platformCommission : transaction.platformCommission ?? transaction.commissionAmount ?? reservation.platformCommission ?? breakdown.platformCommission
          : 0,
        commissionApplicable: breakdown.commissionApplicable,
        ownerEarnings: ownershipType === OWNERSHIP_TYPES.COMPANY
          ? 0
          : rateWasLegacyDefault ? breakdown.ownerEarnings : transaction.ownerEarnings ?? reservation.ownerEarnings ?? breakdown.ownerEarnings,
        staffOwnerEarnings: ownershipType === OWNERSHIP_TYPES.STAFF
          ? transaction.staffOwnerEarnings ?? reservation.staffOwnerEarnings ?? breakdown.staffOwnerEarnings
          : 0,
        companyOwnedRevenue: ownershipType === OWNERSHIP_TYPES.COMPANY
          ? Number(transaction.rentalFee ?? reservation.rentalFee ?? 0)
          : 0,
        transactionStatus: transaction.transactionStatus ?? reservation.transactionStatus,
        paymentStatus,
        payoutStatus: ownershipType === OWNERSHIP_TYPES.COMPANY
          ? 'Not Applicable'
          : transaction.payoutStatus ?? reservation.payoutStatus,
        rentalFeeStatus: awaitingCollection && (!transaction.rentalFeeStatus || transaction.rentalFeeStatus === 'Held')
          ? 'Awaiting Collection'
          : ownershipType === OWNERSHIP_TYPES.COMPANY ? 'Not Applicable' : transaction.rentalFeeStatus ?? reservation.rentalFeeStatus,
        depositStatus: awaitingCollection && (!transaction.depositStatus || transaction.depositStatus === 'Held')
          ? 'Awaiting Collection'
          : transaction.depositStatus ?? reservation.depositStatus,
      }
    })
    const activityIds = new Set((parsed.activity || []).map((entry) => entry.id))
    const addedSampleActivity = initial.activity.filter((entry) =>
      entry.referenceId?.startsWith('CTR-SAMPLE-') && !activityIds.has(entry.id)
    )
    return {
      state: {
        ...initial,
        ...parsed,
        users,
        equipment: normalizedEquipment,
        reservations,
        transactions,
        activity: parsed.activity ? [...addedSampleActivity, ...parsed.activity] : initial.activity,
        expenses: parsed.expenses || [],
        settings,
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
