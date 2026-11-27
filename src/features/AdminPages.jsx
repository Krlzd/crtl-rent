import { useMemo, useState } from 'react'
import { Link, Navigate, Outlet, useLocation, useNavigate } from 'react-router-dom'
import { useDemo } from '../context/DemoContext'
import { commissionBreakdown, heldDepositTotal, isAvailableForDates } from '../data/demoState'
import { DEFAULT_COMMISSION_PERCENT } from '../data/adminConfig'
import { activityEntry, formatMoney, makeReference, notificationEntry, StatusPill, userName } from './shared'
import './Admin.css'

const adminNavigation = [
  ['Overview', '/admin'],
  ['Booth Operations', '/admin/booth'],
  ['Reservations', '/admin/reservations'],
  ['Equipment Inventory', '/admin/equipment'],
  ['QR Scanner', '/admin/scanner'],
  ['Inspections', '/admin/inspections'],
  ['Incident Reports', '/admin/incidents'],
  ['Transactions', '/admin/transactions'],
  ['Payment Verification', '/admin/payments'],
  ['Security Deposits', '/admin/deposits'],
  ['Profit & Revenue Reports', '/admin/reports'],
  ['Activity History', '/admin/activity'],
  ['Demo Controls', '/admin/demo'],
  ['Settings', '/admin/settings'],
]

const dateLabel = (value) => value ? new Date(value).toLocaleString() : '—'
const isCollected = (status) => ['Held by CTRL + RENT', 'Refund Pending', 'Refunded'].includes(status)
const makeActivity = (action, referenceId, description) => activityEntry(action, referenceId, description)

function Stat({ label, value, note }) {
  return <article className="admin-stat"><span>{label}</span><b>{value}</b>{note && <small>{note}</small>}</article>
}

export function AdminLoginPage() {
  const { state, loginAdmin } = useDemo()
  const navigate = useNavigate()
  const location = useLocation()
  const [username, setUsername] = useState('')
  const [password, setPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [error, setError] = useState('')

  if (state.adminSession) return <Navigate to="/admin" replace/>

  const submit = (event) => {
    event.preventDefault()
    if (!loginAdmin(username.trim(), password)) {
      setError('Incorrect administrator username or password.')
      return
    }
    navigate(location.state?.from?.pathname || '/admin', { replace: true })
  }

  return (
    <main className="admin-login-page">
      <form className="admin-login-card" onSubmit={submit}>
        <img src="./batangas-state-university-seal.png" alt="Batangas State University seal"/>
        <span className="admin-demo-label">DEMO ADMIN ACCESS</span>
        <h1>Administrator sign in</h1>
        <p>Access the CTRL + RENT operations and financial console.</p>
        <label>Username<input autoComplete="username" value={username} onChange={(event) => setUsername(event.target.value)} required/></label>
        <label>Password<div className="admin-password-field"><input autoComplete="current-password" type={showPassword ? 'text' : 'password'} value={password} onChange={(event) => setPassword(event.target.value)} required/><button type="button" onClick={() => setShowPassword(!showPassword)}>{showPassword ? 'Hide' : 'Show'}</button></div></label>
        {error && <p className="form-error" role="alert">{error}</p>}
        <button className="button dark" type="submit">Sign in</button>
        <Link to="/">Return to homepage</Link>
        <small>Frontend-only demonstration login. This is not production security.</small>
      </form>
    </main>
  )
}

export function RequireAdmin() {
  const { state } = useDemo()
  const location = useLocation()
  return state.adminSession
    ? <Outlet/>
    : <Navigate to="/admin/login" replace state={{ from: location }}/>
}

export function AdminLayout() {
  const { state, logoutAdmin } = useDemo()
  const navigate = useNavigate()
  const location = useLocation()
  const logout = () => {
    logoutAdmin()
    navigate('/admin/login', { replace: true })
  }
  return (
    <main className="admin-console">
      <aside className="admin-console-sidebar">
        <Link className="admin-console-brand" to="/admin"><img src="./batangas-state-university-seal.png" alt=""/><span>CTRL + RENT<small>ADMIN CONSOLE · DEMO</small></span></Link>
        <nav aria-label="Administrator navigation">
          <span>OVERVIEW</span>
          {adminNavigation.slice(0, 1).map(([label, path]) => <Link className={location.pathname === path ? 'active' : ''} key={path} to={path}>{label}</Link>)}
          <span>OPERATIONS</span>
          {adminNavigation.slice(1, 7).map(([label, path]) => <Link className={location.pathname === path ? 'active' : ''} key={label} to={path}>{label}</Link>)}
          <span>FINANCIAL MANAGEMENT</span>
          {adminNavigation.slice(7, 11).map(([label, path]) => <Link className={location.pathname === path ? 'active' : ''} key={path} to={path}>{label}</Link>)}
          <span>SYSTEM</span>
          {adminNavigation.slice(11).map(([label, path]) => <Link className={location.pathname === path ? 'active' : ''} key={path} to={path}>{label}</Link>)}
        </nav>
        <div className="admin-console-user"><b>{state.adminSession?.username || 'admin'}</b><small>Administrator · demo</small><button onClick={logout}>Log out</button></div>
      </aside>
      <section className="admin-console-main">
        <header className="admin-console-topbar"><div><span>DEMO MODE · Local browser data</span><strong>Administrator: {state.adminSession?.username}</strong></div><Link to="/">View marketplace ↗</Link></header>
        <Outlet/>
        <p className="admin-console-disclaimer">Administrative records are demonstration data stored in this browser. They are not tamper-proof or legally auditable.</p>
      </section>
    </main>
  )
}

function transactionMetrics(state) {
  const transactions = state.transactions || []
  const collected = transactions.filter((entry) => isCollected(entry.status))
  const completed = state.reservations.filter((entry) => entry.reservationStatus === 'Completed')
  const completedIds = new Set(completed.map((entry) => entry.id))
  const completedTransactions = collected.filter((entry) => completedIds.has(entry.reservationId))
  const completedReservations = completed.filter((reservation) => collected.some((transaction) => transaction.reservationId === reservation.id))
  const pendingPayments = transactions.filter((entry) => ['Unpaid', 'Payment Submitted', 'Awaiting Booth Verification'].includes(entry.status))
  const pendingPayouts = completedReservations.filter((reservation) => reservation.rentalFeeStatus !== 'Released to Equipment Owner')
  const expenses = state.expenses || []
  const rentalVolume = collected.reduce((sum, entry) => sum + Number(entry.rentalFee ?? entry.amount ?? 0), 0)
  const platformRevenue = completedTransactions.reduce((sum, entry) => sum + Number(entry.platformCommission ?? 0), 0)
  const ownerPayouts = state.reservations
    .filter((reservation) => reservation.rentalFeeStatus === 'Released to Equipment Owner')
    .reduce((sum, reservation) => sum + Number(reservation.ownerEarnings ?? reservation.rentalFee ?? 0), 0)
  return {
    rentalVolume,
    platformRevenue,
    ownerPayouts,
    depositsHeld: heldDepositTotal(state.reservations, transactions),
    depositsRefunded: state.reservations.filter((entry) => entry.depositStatus === 'Refunded').reduce((sum, entry) => sum + Number(entry.deposit || 0), 0),
    pendingPayments: pendingPayments.length,
    pendingPayouts: pendingPayouts.reduce((sum, entry) => sum + Number(entry.ownerEarnings ?? entry.rentalFee ?? 0), 0),
    completedRentals: completedReservations.length,
    cancelledReservations: state.reservations.filter((entry) => ['Cancelled', 'Rejected'].includes(entry.reservationStatus)).length,
    expenses: expenses.reduce((sum, entry) => sum + Number(entry.amount || 0), 0),
  }
}

export function AdminOverview() {
  const { state } = useDemo()
  const metrics = transactionMetrics(state)
  return (
    <section className="admin-page-content">
      <div className="admin-page-heading"><div><span>BUSINESS SNAPSHOT</span><h1>Admin dashboard</h1><p>Financial and operational status from the shared demo records.</p></div><span className="admin-demo-label">SIMULATED DATA</span></div>
      <div className="admin-stat-grid">
        <Stat label="Gross rental volume" value={formatMoney(metrics.rentalVolume)} note="Collected rental fees · deposits excluded"/>
        <Stat label="Platform commission revenue" value={formatMoney(metrics.platformRevenue)} note="Completed rentals only"/>
        <Stat label="Owner payouts" value={formatMoney(metrics.ownerPayouts)}/>
        <Stat label="Security deposits held" value={formatMoney(metrics.depositsHeld)} note="Refundable liability, not revenue"/>
        <Stat label="Deposits refunded" value={formatMoney(metrics.depositsRefunded)}/>
        <Stat label="Pending payments" value={metrics.pendingPayments}/>
        <Stat label="Pending owner payouts" value={formatMoney(metrics.pendingPayouts)}/>
        <Stat label="Completed rentals" value={metrics.completedRentals}/>
        <Stat label="Cancelled reservations" value={metrics.cancelledReservations}/>
        <Stat label="Operating expenses" value={formatMoney(metrics.expenses)}/>
        <Stat label="Net operating profit" value={formatMoney(metrics.platformRevenue - metrics.expenses)} note="Commission revenue minus expenses"/>
      </div>
      <div className="admin-overview-columns">
        <section className="admin-panel"><h2>Recent administrative activity</h2>{state.activity.slice(0, 8).map((entry) => <p className="admin-activity-row" key={entry.id}><b>{entry.action}</b><span>{entry.description}</span><small>{entry.actor || 'Demo system'} · {dateLabel(entry.timestamp)}</small></p>)}{!state.activity.length && <p>No activity recorded.</p>}</section>
        <section className="admin-panel"><h2>Financial definitions</h2><p>Current platform commission: <b>{state.settings?.commissionPercent ?? DEFAULT_COMMISSION_PERCENT}%</b> of rental fees.</p><p>Owner earnings are the rental fee after commission. Deposits are excluded from both revenue and profit.</p><Link to="/admin/settings">Configure commission →</Link></section>
      </div>
    </section>
  )
}

function rowsForTransactions(state) {
  const rows = []
  for (const transaction of state.transactions) {
    const reservation = state.reservations.find((entry) => entry.id === transaction.reservationId)
    if (!reservation) continue
    const user = (id) => userName(state, id)
    rows.push({
      id: transaction.id,
      reservationId: reservation.id,
      type: 'Rental Payment',
      renter: user(reservation.renterId),
      equipment: reservation.equipmentName,
      owner: user(reservation.ownerId),
      method: transaction.method,
      rentalFee: transaction.rentalFee ?? reservation.rentalFee,
      deposit: transaction.deposit ?? reservation.deposit,
      commission: transaction.platformCommission ?? reservation.platformCommission ?? 0,
      ownerEarnings: transaction.ownerEarnings ?? reservation.ownerEarnings ?? reservation.rentalFee,
      amount: transaction.rentalFee ?? reservation.rentalFee,
      status: transaction.status,
      timestamp: transaction.timestamp,
    })
    if (Number(transaction.deposit ?? reservation.deposit)) rows.push({
      id: `${transaction.id}-deposit`,
      reservationId: reservation.id,
      type: 'Security Deposit Collection',
      renter: user(reservation.renterId),
      equipment: reservation.equipmentName,
      owner: user(reservation.ownerId),
      method: transaction.method,
      rentalFee: 0,
      deposit: transaction.deposit ?? reservation.deposit,
      commission: 0,
      ownerEarnings: 0,
      amount: transaction.deposit ?? reservation.deposit,
      status: transaction.depositStatus || transaction.status,
      timestamp: transaction.timestamp,
    })
    if (reservation.depositStatus === 'Refunded') rows.push({
      id: `${transaction.id}-refund`,
      reservationId: reservation.id,
      type: 'Security Deposit Refund',
      renter: user(reservation.renterId),
      equipment: reservation.equipmentName,
      owner: user(reservation.ownerId),
      method: transaction.method,
      rentalFee: 0,
      deposit: reservation.deposit,
      commission: 0,
      ownerEarnings: 0,
      amount: reservation.deposit,
      status: 'Refunded',
      timestamp: transaction.refundedAt || reservation.returnTimestamp,
    })
    if (reservation.rentalFeeStatus === 'Released to Equipment Owner') rows.push({
      id: `${transaction.id}-payout`,
      reservationId: reservation.id,
      type: 'Owner Payout',
      renter: user(reservation.renterId),
      equipment: reservation.equipmentName,
      owner: user(reservation.ownerId),
      method: transaction.method,
      rentalFee: 0,
      deposit: 0,
      commission: 0,
      ownerEarnings: reservation.ownerEarnings ?? reservation.rentalFee,
      amount: reservation.ownerEarnings ?? reservation.rentalFee,
      status: 'Released to Equipment Owner',
      timestamp: reservation.payoutAt,
    })
  }
  for (const expense of state.expenses || []) rows.push({
    id: expense.id,
    reservationId: '—',
    type: 'Operating Expense',
    renter: '—',
    equipment: expense.name,
    owner: 'CTRL + RENT',
    method: 'Cash',
    rentalFee: 0,
    deposit: 0,
    commission: 0,
    ownerEarnings: 0,
    amount: expense.amount,
    status: 'Recorded',
    timestamp: expense.date,
  })
  return rows.sort((a, b) => String(b.timestamp || '').localeCompare(String(a.timestamp || '')))
}

function useAdminMutations() {
  const { state, updateAdminState, resetDemo } = useDemo()
  const adminAction = (updater) => {
    const accepted = updateAdminState(updater)
    return accepted
  }
  return { state, adminAction, resetDemo }
}

export function AdminDataPage() {
  const { state, adminAction, resetDemo } = useAdminMutations()
  const location = useLocation()
  const path = location.pathname.split('/').pop()
  const [query, setQuery] = useState('')
  const [statusFilter, setStatusFilter] = useState('All')
  const [methodFilter, setMethodFilter] = useState('All')
  const [typeFilter, setTypeFilter] = useState('All')
  const [dateFilter, setDateFilter] = useState('')
  const [selectedTransaction, setSelectedTransaction] = useState(null)
  const [paymentNotes, setPaymentNotes] = useState({})
  const [incidentForm, setIncidentForm] = useState({ reservationId: state.reservations[0]?.id || '', category: 'Other', description: '' })
  const [note, setNote] = useState('')
  const [expenseForm, setExpenseForm] = useState({ name: '', category: 'Booth supplies', amount: '', date: new Date().toISOString().slice(0, 10), description: '' })
  const [commission, setCommission] = useState(String(state.settings?.commissionPercent ?? DEFAULT_COMMISSION_PERCENT))
  const rows = useMemo(() => rowsForTransactions(state), [state])
  const visibleRows = rows.filter((row) =>
    `${row.id} ${row.reservationId} ${row.renter} ${row.equipment}`.toLowerCase().includes(query.toLowerCase()) &&
    (statusFilter === 'All' || row.status === statusFilter) &&
    (methodFilter === 'All' || row.method === methodFilter) &&
    (typeFilter === 'All' || row.type === typeFilter) &&
    (!dateFilter || String(row.timestamp || '').slice(0, 10) === dateFilter)
  )
  const reservations = state.reservations.filter((reservation) => `${reservation.id} ${reservation.equipmentName} ${userName(state, reservation.renterId)}`.toLowerCase().includes(query.toLowerCase()))

  const verifyPayment = (transaction) => adminAction((previous) => {
    const current = previous.transactions.find((entry) => entry.id === transaction.id)
    if (!current || !['Unpaid', 'Payment Submitted', 'Awaiting Booth Verification'].includes(current.status)) return previous
    const now = new Date().toISOString()
    return {
      ...previous,
      transactions: previous.transactions.map((entry) => entry.id === transaction.id ? { ...entry, status: 'Held by CTRL + RENT', depositStatus: 'Held', rentalFeeStatus: 'Held', verifiedAt: now } : entry),
      reservations: previous.reservations.map((entry) => entry.id === transaction.reservationId ? { ...entry, paymentStatus: 'Held by CTRL + RENT', depositStatus: 'Held', rentalFeeStatus: 'Held' } : entry),
      activity: [makeActivity('Payment verified', transaction.reservationId, `Payment ${transaction.id} was verified by the administrator.`), ...previous.activity],
      notifications: [notificationEntry('booth-team', `Payment for ${transaction.reservationId} was verified.`), ...previous.notifications],
    }
  })

  const processRefund = (reservation) => adminAction((previous) => {
    const current = previous.reservations.find((entry) => entry.id === reservation.id)
    if (!current || !['Refund Pending', 'Eligible for Refund'].includes(current.depositStatus)) return previous
    const now = new Date().toISOString()
    return {
      ...previous,
      reservations: previous.reservations.map((entry) => entry.id === reservation.id ? { ...entry, depositStatus: 'Refunded' } : entry),
      transactions: previous.transactions.map((entry) => entry.reservationId === reservation.id ? { ...entry, status: 'Refunded', depositStatus: 'Refunded', refundedAt: now } : entry),
      activity: [makeActivity('Simulated deposit refund', reservation.id, `${formatMoney(reservation.deposit)} deposit marked refunded.`), ...previous.activity],
    }
  })

  const rejectPayment = (transaction) => {
    const adminNote = (paymentNotes[transaction.id] || '').trim()
    if (!adminNote) {
      setNote('Add an administrative note before rejecting a payment.')
      return
    }
    adminAction((previous) => {
      const current = previous.transactions.find((entry) => entry.id === transaction.id)
      if (!current || !['Unpaid', 'Payment Submitted', 'Awaiting Booth Verification'].includes(current.status)) return previous
      return {
        ...previous,
        transactions: previous.transactions.map((entry) => entry.id === transaction.id ? { ...entry, status: 'Payment Rejected', adminNote, rejectedAt: new Date().toISOString() } : entry),
        reservations: previous.reservations.map((entry) => entry.id === transaction.reservationId ? { ...entry, paymentStatus: 'Payment Rejected' } : entry),
        activity: [makeActivity('Payment rejected', transaction.reservationId, `Payment rejected: ${adminNote}`), ...previous.activity],
      }
    })
    setNote(`Payment ${transaction.id} rejected with an administrative note.`)
  }

  const releasePayout = (reservation) => adminAction((previous) => {
    const current = previous.reservations.find((entry) => entry.id === reservation.id)
    if (!current || current.reservationStatus !== 'Completed' || current.rentalFeeStatus === 'Released to Equipment Owner') return previous
    const now = new Date().toISOString()
    return {
      ...previous,
      reservations: previous.reservations.map((entry) => entry.id === reservation.id ? { ...entry, rentalFeeStatus: 'Released to Equipment Owner', payoutAt: now } : entry),
      transactions: previous.transactions.map((entry) => entry.reservationId === reservation.id ? { ...entry, rentalFeeStatus: 'Released to Equipment Owner', payoutAt: now } : entry),
      activity: [makeActivity('Owner payout released', reservation.id, `${formatMoney(reservation.ownerEarnings ?? reservation.rentalFee)} released to ${userName(previous, reservation.ownerId)}.`), ...previous.activity],
    }
  })

  const addExpense = (event) => {
    event.preventDefault()
    const amount = Number(expenseForm.amount)
    if (!expenseForm.name.trim() || !Number.isFinite(amount) || amount <= 0) {
      setNote('Enter an expense name and a positive amount.')
      return
    }
    const expense = { ...expenseForm, id: makeReference('EXP'), name: expenseForm.name.trim(), amount, description: expenseForm.description.trim(), createdAt: new Date().toISOString() }
    adminAction((previous) => ({
      ...previous,
      expenses: [expense, ...(previous.expenses || [])],
      activity: [makeActivity('Operating expense recorded', expense.id, `${expense.name}: ${formatMoney(amount)}.`), ...previous.activity],
    }))
    setExpenseForm({ ...expenseForm, name: '', amount: '', description: '' })
    setNote('Expense saved to the shared demo ledger.')
  }

  const saveCommission = (event) => {
    event.preventDefault()
    const value = Number(commission)
    if (!Number.isFinite(value) || value < 0 || value > 100) {
      setNote('Commission must be between 0% and 100%.')
      return
    }
    adminAction((previous) => ({
      ...previous,
      settings: { ...previous.settings, commissionPercent: value },
      activity: [makeActivity('Commission setting updated', 'settings', `New rentals use a ${value}% platform commission.`), ...previous.activity],
    }))
    setNote(`Commission set to ${value}% for new reservations.`)
  }

  const changeReservationStatus = (reservation, status) => adminAction((previous) => {
    const current = previous.reservations.find((entry) => entry.id === reservation.id)
    const allowed = status === 'Lender Unavailable'
      ? ['Approved', 'Reserved'].includes(current?.reservationStatus)
      : current?.reservationStatus === 'Reservation Pending' && ['Approved', 'Rejected'].includes(status)
    if (!current || !allowed) return previous
    const activeOther = previous.reservations.some((entry) =>
      entry.id !== reservation.id && entry.equipmentId === reservation.equipmentId &&
      !['Rejected', 'Cancelled', 'Completed'].includes(entry.reservationStatus)
    )
    return {
      ...previous,
      reservations: previous.reservations.map((entry) => entry.id === reservation.id ? { ...entry, reservationStatus: status, updatedAt: new Date().toISOString() } : entry),
      equipment: previous.equipment.map((item) => item.id === reservation.equipmentId ? {
        ...item,
        currentStatus: status === 'Approved' ? 'Reserved' : status === 'Rejected' ? activeOther ? 'Reservation Pending' : 'Available' : status === 'Lender Unavailable' ? 'Temporarily Unavailable' : item.currentStatus,
      } : item),
      activity: [makeActivity(`Reservation ${status.toLowerCase()}`, reservation.id, `Administrator updated reservation status to ${status}.`), ...previous.activity],
    }
  })

  const createIncident = (event) => {
    event.preventDefault()
    const reservation = state.reservations.find((entry) => entry.id === incidentForm.reservationId)
    if (!reservation || !incidentForm.description.trim()) {
      setNote('Select a reservation and provide an incident description.')
      return
    }
    const incident = {
      id: makeReference('INC'),
      reservationId: reservation.id,
      equipmentId: reservation.equipmentId,
      category: incidentForm.category,
      description: incidentForm.description.trim(),
      status: 'Under Internal Review',
      timestamp: new Date().toISOString(),
    }
    adminAction((previous) => ({
      ...previous,
      incidents: [incident, ...previous.incidents],
      activity: [makeActivity('Incident report created', incident.id, `${incident.category} recorded for ${reservation.id}.`), ...previous.activity],
    }))
    setIncidentForm({ ...incidentForm, description: '' })
    setNote(`Incident ${incident.id} recorded for internal review.`)
  }

  const generateIncidentReport = () => {
    const reservation = state.reservations[0]
    if (!reservation) {
      setNote('Generate a reservation before creating a sample incident.')
      return
    }
    const incident = {
      id: makeReference('INC'),
      reservationId: reservation.id,
      equipmentId: reservation.equipmentId,
      category: 'Unresolved reservation',
      description: 'Sample internal report generated from demo controls.',
      status: 'Under Internal Review',
      timestamp: new Date().toISOString(),
    }
    adminAction((previous) => ({
      ...previous,
      incidents: [incident, ...previous.incidents],
      activity: [makeActivity('Incident report created', incident.id, `Sample report recorded for ${reservation.id}.`), ...previous.activity],
    }))
    setNote(`Sample incident ${incident.id} added.`)
  }

  const confirmReset = () => {
    if (window.confirm('Reset all local demonstration data to the original sample state?')) resetDemo()
  }

  const markEquipmentUnavailable = (item) => adminAction((previous) => ({
    ...previous,
    equipment: previous.equipment.map((entry) => entry.id === item.id ? {
      ...entry,
      currentStatus: entry.currentStatus === 'Temporarily Unavailable' ? 'Available' : 'Temporarily Unavailable',
      availability: entry.currentStatus === 'Temporarily Unavailable',
    } : entry),
    activity: [makeActivity('Equipment availability changed', item.equipmentCode, `${item.name} availability updated.`), ...previous.activity],
  }))

  const updateIncident = (incidentId, status) => adminAction((previous) => ({
    ...previous,
    incidents: previous.incidents.map((entry) => entry.id === incidentId ? { ...entry, status } : entry),
    activity: [makeActivity('Incident status updated', incidentId, `Status changed to ${status}.`), ...previous.activity],
  }))

  const generateReservation = (method) => {
    const item = state.equipment.find((entry) => entry.source === 'student' && entry.currentStatus === 'Available')
    if (!item) {
      setNote('No available student-owned equipment to use for a sample reservation.')
      return
    }

    const startDate = new Date(Date.now() + 14 * 86400000).toISOString().slice(0, 10)
    const returnDate = new Date(Date.now() + 15 * 86400000).toISOString().slice(0, 10)
    if (!isAvailableForDates(state, item, startDate, returnDate)) {
      setNote('No conflict-free sample date is available for this item.')
      return
    }
    const rentalDays = 2
    const rentalFee = item.pricePerDay * rentalDays
    const deposit = item.deposit || 1000
    const commissionPercent = state.settings?.commissionPercent ?? DEFAULT_COMMISSION_PERCENT
    const breakdown = commissionBreakdown(rentalFee, commissionPercent)
    const reservation = {
      id: makeReference('CTR'), equipmentId: item.id, equipmentName: item.name, equipmentCode: item.equipmentCode,
      renterId: state.currentUserId, ownerId: item.ownerId, startDate, returnDate, rentalDays, rentalFee,
      totalCost: rentalFee + deposit, deposit, commissionPercent, ...breakdown, paymentMethod: method,
      paymentStatus: method === 'Cash' ? 'Unpaid' : 'Awaiting Booth Verification',
      rentalFeeStatus: 'Awaiting Collection', depositStatus: 'Awaiting Collection',
      reservationStatus: 'Reservation Pending', agreementAcknowledged: true,
      privacyAcknowledged: item.category === 'Laptops', backupEquipmentId: null, createdAt: new Date().toISOString(),
      pickupTimestamp: null, returnTimestamp: null,
    }
    const transaction = {
      id: makeReference('TXN'), reservationId: reservation.id, amount: reservation.totalCost, rentalFee,
      deposit, ...breakdown, method, status: reservation.paymentStatus, timestamp: new Date().toISOString(),
      reference: `${method.toUpperCase()}-${reservation.id}`,
      rentalFeeStatus: reservation.rentalFeeStatus, depositStatus: reservation.depositStatus,
    }
    adminAction((previous) => {
      if (!isAvailableForDates(previous, item, startDate, returnDate)) return previous
      return {
      ...previous,
      reservations: [reservation, ...previous.reservations],
      transactions: [transaction, ...previous.transactions],
      equipment: previous.equipment.map((entry) => entry.id === item.id ? { ...entry, currentStatus: 'Reservation Pending' } : entry),
      activity: [makeActivity('Sample reservation generated', reservation.id, `${method} reservation created for ${item.name}.`), ...previous.activity],
      }
    })
    setNote(`${method} sample reservation ${reservation.id} added to shared data.`)
  }

  const simulatePickup = () => {
    const reservation = state.reservations.find((entry) => entry.reservationStatus === 'Approved' && entry.paymentStatus === 'Held by CTRL + RENT')
    if (!reservation) {
      setNote('Approve a reservation and verify payment before simulating pickup.')
      return
    }
    const now = new Date().toISOString()
    const inspection = { id: makeReference('INSP'), equipmentId: reservation.equipmentId, reservationId: reservation.id, type: 'Pickup', condition: 'Acceptable', notes: 'Generated from demo controls.', timestamp: now, staffName: 'CTRL + RENT Booth Team' }
    adminAction((previous) => {
      const current = previous.reservations.find((entry) => entry.id === reservation.id)
      if (!current || current.reservationStatus !== 'Approved' || current.paymentStatus !== 'Held by CTRL + RENT') return previous
      return {
      ...previous,
      reservations: previous.reservations.map((entry) => entry.id === reservation.id ? { ...entry, reservationStatus: 'Currently Rented', pickupTimestamp: now } : entry),
      equipment: previous.equipment.map((item) => item.id === reservation.equipmentId ? { ...item, currentStatus: 'Currently Rented', custodyHistory: [{ timestamp: now, description: 'Simulated pickup recorded from demo controls.' }, ...item.custodyHistory] } : item),
      inspections: [inspection, ...previous.inspections],
      activity: [makeActivity('Pickup simulated', reservation.id, `${reservation.equipmentCode} marked as handed to renter.`), ...previous.activity],
      }
    })
    setNote(`Pickup simulated for ${reservation.id}.`)
  }

  const simulateReturn = () => {
    const reservation = state.reservations.find((entry) => entry.reservationStatus === 'Currently Rented')
    if (!reservation) {
      setNote('There are no currently rented reservations to return.')
      return
    }
    const now = new Date().toISOString()
    const inspection = { id: makeReference('INSP'), equipmentId: reservation.equipmentId, reservationId: reservation.id, type: 'Return', condition: 'Returned in acceptable condition', notes: 'Generated from demo controls.', timestamp: now, staffName: 'CTRL + RENT Booth Team' }
    adminAction((previous) => {
      const current = previous.reservations.find((entry) => entry.id === reservation.id)
      if (!current || current.reservationStatus !== 'Currently Rented') return previous
      return {
      ...previous,
      reservations: previous.reservations.map((entry) => entry.id === reservation.id ? { ...entry, reservationStatus: 'Completed', depositStatus: 'Refund Pending', returnTimestamp: now } : entry),
      transactions: previous.transactions.map((entry) => entry.reservationId === reservation.id ? { ...entry, depositStatus: 'Refund Pending', status: 'Refund Pending' } : entry),
      equipment: previous.equipment.map((item) => item.id === reservation.equipmentId ? { ...item, currentStatus: 'Returned', custodyHistory: [{ timestamp: now, description: 'Simulated return recorded from demo controls.' }, ...item.custodyHistory] } : item),
      inspections: [inspection, ...previous.inspections],
      activity: [makeActivity('Return simulated', reservation.id, 'Equipment return completed; deposit is eligible for staff refund processing.'), ...previous.activity],
      }
    })
    setNote(`Return simulated for ${reservation.id}.`)
  }

  const simulateUnavailableHandover = () => {
    const reservation = state.reservations.find((entry) => ['Approved', 'Reserved'].includes(entry.reservationStatus))
    if (!reservation) {
      setNote('Approve a reservation before simulating an unsuccessful lender handover.')
      return
    }
    changeReservationStatus(reservation, 'Lender Unavailable')
    setNote(`Lender handover marked unavailable for ${reservation.id}.`)
  }

  const allocateBackup = () => {
    const reservation = state.reservations.find((entry) => entry.reservationStatus === 'Lender Unavailable')
    const original = reservation && state.equipment.find((item) => item.id === reservation.equipmentId)
    const backup = original && state.equipment.find((item) =>
      item.source === 'organization' && item.category === original.category &&
      isAvailableForDates(state, item, reservation.startDate, reservation.returnDate, reservation.id)
    )
    if (!reservation || !backup) {
      setNote('No compatible available backup can be allocated right now.')
      return
    }
    adminAction((previous) => ({
      ...previous,
      reservations: previous.reservations.map((entry) => entry.id === reservation.id ? { ...entry, reservationStatus: 'Backup Proposed', backupEquipmentId: backup.id } : entry),
      activity: [makeActivity('Backup equipment proposed', reservation.id, `${backup.name} proposed to the renter for approval.`), ...previous.activity],
      notifications: [notificationEntry(reservation.renterId, `A backup replacement (${backup.name}) was proposed for reservation ${reservation.id}.`), ...previous.notifications],
    }))
    setNote(`${backup.name} proposed for ${reservation.id}; the renter must accept before reassignment.`)
  }

  const downloadCsv = () => {
    const headers = ['Transaction ID', 'Reservation ID', 'Type', 'Renter', 'Equipment', 'Owner', 'Payment Method', 'Rental Fee', 'Security Deposit', 'Platform Commission', 'Owner Earnings', 'Amount', 'Status', 'Date']
    const escape = (value) => `"${String(value ?? '').replace(/"/g, '""')}"`
    const csv = [headers, ...visibleRows.map((row) => [row.id, row.reservationId, row.type, row.renter, row.equipment, row.owner, row.method, row.rentalFee, row.deposit, row.commission, row.ownerEarnings, row.amount, row.status, row.timestamp])]
      .map((record) => record.map(escape).join(',')).join('\r\n')
    const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }))
    const link = document.createElement('a')
    link.href = url
    link.download = 'ctrl-rent-financial-report.csv'
    link.click()
    URL.revokeObjectURL(url)
  }

  const headingByPath = {
    transactions: 'Transactions',
    payments: 'Payment verification',
    deposits: 'Security deposits',
    reservations: 'Reservations',
    equipment: 'Equipment inventory',
    inspections: 'Inspections',
    incidents: 'Incident reports',
    reports: 'Profit & revenue reports',
    activity: 'Activity history',
    settings: 'Settings',
    demo: 'Demo control center',
  }

  return (
    <section className="admin-page-content">
      <div className="admin-page-heading"><div><span>ADMINISTRATION</span><h1>{headingByPath[path] || 'Admin dashboard'}</h1><p>Shared CTRL + RENT demo records · values are simulated.</p></div></div>
      {note && <p className="status-note" role="status">{note}</p>}
      {['transactions', 'reports'].includes(path) && <div className="admin-filter-row"><input aria-label="Search transaction, reservation, renter or equipment" value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search transaction, reservation, renter or equipment"/><select aria-label="Filter by type" value={typeFilter} onChange={(event) => setTypeFilter(event.target.value)}><option>All</option>{[...new Set(rows.map((row) => row.type))].map((type) => <option key={type}>{type}</option>)}</select><select aria-label="Filter by status" value={statusFilter} onChange={(event) => setStatusFilter(event.target.value)}><option>All</option>{[...new Set(rows.map((row) => row.status))].map((status) => <option key={status}>{status}</option>)}</select><select aria-label="Filter by payment method" value={methodFilter} onChange={(event) => setMethodFilter(event.target.value)}><option>All</option>{['GCash', 'Maya', 'Cash'].map((method) => <option key={method}>{method}</option>)}</select><input aria-label="Filter by date" type="date" value={dateFilter} onChange={(event) => setDateFilter(event.target.value)}/><button className="button dark" onClick={downloadCsv}>Export report</button></div>}

      {path === 'transactions' && <><div className="admin-panel admin-table-wrap"><table><thead><tr>{['Transaction', 'Reservation', 'Type', 'Renter / owner', 'Equipment', 'Method', 'Rental', 'Deposit', 'Commission', 'Owner earnings', 'Status', 'Date', 'Details'].map((title) => <th key={title}>{title}</th>)}</tr></thead><tbody>{visibleRows.map((row) => <tr key={row.id}><td>{row.id}</td><td>{row.reservationId}</td><td>{row.type}</td><td>{row.renter}<small>{row.owner}</small></td><td>{row.equipment}</td><td>{row.method}</td><td>{formatMoney(row.rentalFee)}</td><td>{formatMoney(row.deposit)}</td><td>{formatMoney(row.commission)}</td><td>{formatMoney(row.ownerEarnings)}</td><td><StatusPill value={row.status}/></td><td>{dateLabel(row.timestamp)}</td><td><button onClick={() => setSelectedTransaction(row)}>View details</button></td></tr>)}</tbody></table>{!visibleRows.length && <p>No transactions match the filters.</p>}</div>{selectedTransaction && <section className="admin-panel"><h2>Transaction details · {selectedTransaction.id}</h2><p>{selectedTransaction.type} · reservation {selectedTransaction.reservationId} · {selectedTransaction.status}</p><p>Renter: {selectedTransaction.renter} · Equipment: {selectedTransaction.equipment} · Owner: {selectedTransaction.owner}</p><p>Rental {formatMoney(selectedTransaction.rentalFee)} · Deposit {formatMoney(selectedTransaction.deposit)} · Commission {formatMoney(selectedTransaction.commission)} · Owner earnings {formatMoney(selectedTransaction.ownerEarnings)} · Total {formatMoney(selectedTransaction.amount)}</p><button onClick={() => setSelectedTransaction(null)}>Close details</button></section>}</>}

      {path === 'payments' && <div className="admin-panel admin-table-wrap"><table><thead><tr><th>Renter</th><th>Reservation / equipment</th><th>Method</th><th>Rental fee</th><th>Deposit</th><th>Total</th><th>Submitted</th><th>Status</th><th>Admin note / action</th></tr></thead><tbody>{state.transactions.filter((entry) => ['Unpaid', 'Payment Submitted', 'Awaiting Booth Verification'].includes(entry.status)).map((transaction) => { const reservation = state.reservations.find((entry) => entry.id === transaction.reservationId); return reservation && <tr key={transaction.id}><td>{userName(state, reservation.renterId)}</td><td>{reservation.id}<small>{reservation.equipmentName}</small></td><td>{transaction.method}</td><td>{formatMoney(transaction.rentalFee ?? reservation.rentalFee)}</td><td>{formatMoney(transaction.deposit ?? reservation.deposit)}</td><td>{formatMoney(transaction.amount)}</td><td>{dateLabel(transaction.timestamp)}</td><td><StatusPill value={transaction.status}/></td><td><input aria-label={`Admin note for ${transaction.id}`} value={paymentNotes[transaction.id] || ''} onChange={(event) => setPaymentNotes({ ...paymentNotes, [transaction.id]: event.target.value })}/><button className="button dark" onClick={() => verifyPayment(transaction)}>Verify</button><button onClick={() => rejectPayment(transaction)}>Reject</button></td></tr>})}</tbody></table></div>}

      {path === 'deposits' && <div className="admin-panel admin-table-wrap"><table><thead><tr><th>Reservation / equipment</th><th>Renter</th><th>Amount</th><th>Collection</th><th>Inspection</th><th>Refund</th><th>Action</th></tr></thead><tbody>{state.reservations.map((reservation) => { const inspection = state.inspections.find((entry) => entry.reservationId === reservation.id && entry.type === 'Return'); return <tr key={reservation.id}><td>{reservation.id}<small>{reservation.equipmentName}</small></td><td>{userName(state, reservation.renterId)}</td><td>{formatMoney(reservation.deposit)}</td><td>{reservation.paymentStatus}</td><td>{inspection?.condition || 'Not returned'}</td><td><StatusPill value={reservation.reservationStatus === 'Requires Review' ? 'Requires Review' : reservation.depositStatus || 'Held'}/></td><td>{['Refund Pending', 'Eligible for Refund'].includes(reservation.depositStatus) && <button className="button dark" onClick={() => processRefund(reservation)}>Record simulated refund</button>}</td></tr>})}</tbody></table></div>}

      {path === 'reservations' && <div className="admin-panel admin-table-wrap"><div className="admin-filter-row"><input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search reservations"/></div><table><thead><tr><th>Reservation</th><th>Renter / lender</th><th>Equipment</th><th>Rental window</th><th>Payment</th><th>Reservation status</th><th>Deposit</th><th>Payout</th><th>Action</th></tr></thead><tbody>{reservations.map((reservation) => <tr key={reservation.id}><td>{reservation.id}<small>{formatMoney(reservation.totalCost)}</small></td><td>{userName(state, reservation.renterId)}<small>{userName(state, reservation.ownerId)}</small></td><td>{reservation.equipmentName}</td><td>{reservation.startDate} – {reservation.returnDate}</td><td><StatusPill value={reservation.paymentStatus}/></td><td><StatusPill value={reservation.reservationStatus}/></td><td>{reservation.depositStatus}</td><td>{reservation.rentalFeeStatus || 'Awaiting Collection'}</td><td>{reservation.reservationStatus === 'Reservation Pending' && <><button onClick={() => changeReservationStatus(reservation, 'Approved')}>Approve</button><button onClick={() => changeReservationStatus(reservation, 'Rejected')}>Reject</button></>}{reservation.reservationStatus === 'Completed' && reservation.rentalFeeStatus !== 'Released to Equipment Owner' && <button onClick={() => releasePayout(reservation)}>Release payout</button>}</td></tr>)}</tbody></table></div>}

      {path === 'equipment' && <div className="admin-panel admin-table-wrap"><table><thead><tr><th>Equipment ID</th><th>Name / category</th><th>Owner</th><th>Source</th><th>Rate</th><th>Availability</th><th>Current reservation</th><th>QR identifier</th><th>Action</th></tr></thead><tbody>{state.equipment.map((item) => { const reservation = state.reservations.find((entry) => entry.equipmentId === item.id && !['Cancelled', 'Rejected', 'Completed'].includes(entry.reservationStatus)); return <tr key={item.id}><td>{item.equipmentCode}</td><td>{item.name}<small>{item.category}</small></td><td>{userName(state, item.ownerId)}</td><td>{item.source}</td><td>{formatMoney(item.pricePerDay)}/day</td><td><StatusPill value={item.currentStatus}/></td><td>{reservation?.id || '—'}</td><td>{item.qrCode}</td><td><button onClick={() => markEquipmentUnavailable(item)}>{item.currentStatus === 'Temporarily Unavailable' ? 'Mark available' : 'Disable listing'}</button></td></tr>})}</tbody></table></div>}

      {path === 'inspections' && <div className="admin-panel admin-table-wrap"><table><thead><tr><th>Inspection</th><th>Reservation</th><th>Equipment</th><th>Type</th><th>Condition</th><th>Notes</th><th>Staff / date</th></tr></thead><tbody>{state.inspections.map((entry) => <tr key={entry.id}><td>{entry.id}</td><td>{entry.reservationId}</td><td>{state.equipment.find((item) => item.id === entry.equipmentId)?.name}</td><td>{entry.type}</td><td>{entry.condition}</td><td>{entry.notes || '—'}</td><td>{entry.staffName || 'Admin'}<small>{dateLabel(entry.timestamp)}</small></td></tr>)}</tbody></table>{!state.inspections.length && <p>No inspections recorded.</p>}</div>}

      {path === 'incidents' && <><form className="admin-panel admin-form" onSubmit={createIncident}><h2>Create internal incident report</h2><label>Related reservation<select value={incidentForm.reservationId} onChange={(event) => setIncidentForm({ ...incidentForm, reservationId: event.target.value })}>{state.reservations.map((reservation) => <option key={reservation.id} value={reservation.id}>{reservation.id} · {reservation.equipmentName}</option>)}</select></label><label>Category<select value={incidentForm.category} onChange={(event) => setIncidentForm({ ...incidentForm, category: event.target.value })}>{['Unreturned equipment', 'Late return', 'Suspected damage', 'Unresolved reservation', 'Other'].map((category) => <option key={category}>{category}</option>)}</select></label><label>Description<textarea required value={incidentForm.description} onChange={(event) => setIncidentForm({ ...incidentForm, description: event.target.value })}/></label><button className="button dark">Create report</button></form><div className="admin-panel admin-table-wrap"><table><thead><tr><th>Incident</th><th>Reservation / equipment</th><th>Category / description</th><th>Date</th><th>Status</th></tr></thead><tbody>{state.incidents.map((entry) => <tr key={entry.id}><td>{entry.id}</td><td>{entry.reservationId}<small>{state.equipment.find((item) => item.id === entry.equipmentId)?.equipmentCode}</small></td><td>{entry.category}<small>{entry.description}</small></td><td>{dateLabel(entry.timestamp)}</td><td><select value={entry.status} onChange={(event) => updateIncident(entry.id, event.target.value)}>{['Under Internal Review', 'Awaiting Student Response', 'Pending Resolution', 'For Administrative Referral', 'Resolved'].map((status) => <option key={status}>{status}</option>)}</select></td></tr>)}</tbody></table>{!state.incidents.length && <p>No incident reports.</p>}</div></>}

      {path === 'reports' && <Reports state={state} metrics={transactionMetrics(state)}/>}

      {path === 'activity' && <div className="admin-panel">{state.activity.map((entry) => <p className="admin-activity-row" key={entry.id}><b>{entry.action}</b><span>{entry.description}</span><small>{entry.actor || 'Demo system'} · {dateLabel(entry.timestamp)}</small></p>)}{!state.activity.length && <p>No activity recorded.</p>}</div>}

      {path === 'settings' && <form className="admin-panel admin-form" onSubmit={saveCommission}><h2>Platform commission</h2><p>Applies to new reservations only. Existing bookings keep their original commission rate.</p><label>Commission percentage<input type="number" min="0" max="100" step="0.5" value={commission} onChange={(event) => setCommission(event.target.value)}/></label><p>Deposits are not included in the commission calculation.</p><button className="button dark">Save commission</button></form>}

      {path === 'settings' && <form className="admin-panel admin-form" onSubmit={addExpense}><h2>Record operating expense</h2><div className="admin-form-grid"><label>Expense name<input required value={expenseForm.name} onChange={(event) => setExpenseForm({ ...expenseForm, name: event.target.value })}/></label><label>Category<select value={expenseForm.category} onChange={(event) => setExpenseForm({ ...expenseForm, category: event.target.value })}>{['Booth supplies', 'Printing', 'Maintenance', 'QR stickers', 'Equipment maintenance', 'Other'].map((category) => <option key={category}>{category}</option>)}</select></label><label>Amount (₱)<input type="number" min="0.01" step="0.01" required value={expenseForm.amount} onChange={(event) => setExpenseForm({ ...expenseForm, amount: event.target.value })}/></label><label>Date<input type="date" required value={expenseForm.date} onChange={(event) => setExpenseForm({ ...expenseForm, date: event.target.value })}/></label></div><label>Description<textarea value={expenseForm.description} onChange={(event) => setExpenseForm({ ...expenseForm, description: event.target.value })}/></label><button className="button dark">Save expense</button></form>}

      {path === 'demo' && <div className="admin-panel admin-demo-actions"><h2>Generate shared demonstration records</h2><p>All generated bookings and transactions are visible to the admin, renter, and booth views in this browser.</p>{['GCash', 'Maya', 'Cash'].map((method) => <button key={method} className="button dark" onClick={() => generateReservation(method)}>Generate {method} reservation</button>)}<button onClick={simulatePickup}>Simulate equipment pickup</button><button onClick={simulateReturn}>Simulate equipment return</button><button onClick={simulateUnavailableHandover}>Simulate unsuccessful lender handover</button><button onClick={allocateBackup}>Propose available backup</button><button onClick={generateIncidentReport}>Generate sample incident</button><button onClick={() => adminAction((previous) => ({ ...previous, expenses: [{ id: makeReference('EXP'), name: 'Presentation booth supplies', category: 'Booth supplies', amount: 250, date: new Date().toISOString().slice(0, 10), description: 'Sample expense', createdAt: new Date().toISOString() }, ...(previous.expenses || [])], activity: [makeActivity('Sample expense generated', 'demo', 'A sample ₱250 booth expense was added.'), ...previous.activity] }))}>Add sample expense</button><button className="button danger" onClick={confirmReset}>Reset all demo data</button></div>}
    </section>
  )
}

function Reports({ state, metrics }) {
  const [period, setPeriod] = useState('All time')
  const periodDays = { 'This week': 7, 'This month': 30, 'This year': 365 }
  const cutoff = periodDays[period] ? Date.now() - periodDays[period] * 86400000 : 0
  const inPeriod = (value) => !cutoff || (value && Date.parse(value) >= cutoff)
  const transactions = state.transactions.filter((entry) => isCollected(entry.status) && inPeriod(entry.timestamp))
  const expenses = (state.expenses || []).filter((entry) => inPeriod(entry.date))
  const revenue = transactions.reduce((sum, entry) => {
    const reservation = state.reservations.find((item) => item.id === entry.reservationId)
    return sum + (reservation?.reservationStatus === 'Completed' ? Number(entry.platformCommission || 0) : 0)
  }, 0)
  const volume = transactions.reduce((sum, entry) => sum + Number(entry.rentalFee || 0), 0)
  const expenseTotal = expenses.reduce((sum, entry) => sum + Number(entry.amount || 0), 0)
  const ownerPayouts = state.reservations.filter((entry) => entry.rentalFeeStatus === 'Released to Equipment Owner' && inPeriod(entry.payoutAt))
    .reduce((sum, entry) => sum + Number(entry.ownerEarnings ?? entry.rentalFee), 0)
  const toMap = (items) => [...items.entries()].sort((a, b) => a[0].localeCompare(b[0]))
  const monthlyCommission = new Map()
  const categoryVolume = new Map()
  const paymentMethods = new Map()
  const expenseCategories = new Map()
  for (const transaction of transactions) {
    const reservation = state.reservations.find((entry) => entry.id === transaction.reservationId)
    if (reservation?.reservationStatus === 'Completed') {
      const month = String(reservation.returnTimestamp || transaction.timestamp).slice(0, 7)
      monthlyCommission.set(month, (monthlyCommission.get(month) || 0) + Number(transaction.platformCommission || 0))
    }
    const category = state.equipment.find((item) => item.id === reservation?.equipmentId)?.category || 'Other'
    categoryVolume.set(category, (categoryVolume.get(category) || 0) + Number(transaction.rentalFee || 0))
    paymentMethods.set(transaction.method, (paymentMethods.get(transaction.method) || 0) + 1)
  }
  for (const expense of expenses) expenseCategories.set(expense.category, (expenseCategories.get(expense.category) || 0) + Number(expense.amount || 0))
  const deposits = new Map()
  for (const reservation of state.reservations) {
    const status = reservation.reservationStatus === 'Requires Review' ? 'Requires Review' : reservation.depositStatus || 'Held'
    deposits.set(status, (deposits.get(status) || 0) + 1)
  }
  const bars = [
    ['Platform commission by month', toMap(monthlyCommission), true],
    ['Rental volume by equipment category', toMap(categoryVolume), true],
    ['Payment methods', toMap(paymentMethods), false],
    ['Deposit status distribution', toMap(deposits), false],
    ['Operating expenses by category', toMap(expenseCategories), true],
  ]
  return <div className="admin-reports"><label className="admin-period-filter">Report period<select value={period} onChange={(event) => setPeriod(event.target.value)}>{['This week', 'This month', 'This year', 'All time'].map((value) => <option key={value}>{value}</option>)}</select></label><div className="admin-stat-grid"><Stat label="Gross rental volume" value={formatMoney(volume)}/><Stat label="Commission revenue" value={formatMoney(revenue)}/><Stat label="Operating expenses" value={formatMoney(expenseTotal)}/><Stat label="Net operating profit" value={formatMoney(revenue - expenseTotal)}/><Stat label="Owner payouts" value={formatMoney(ownerPayouts)}/><Stat label="Deposits held" value={formatMoney(metrics.depositsHeld)}/></div><div className="admin-report-grid">{bars.map(([title, entries, currency]) => <BarsPanel key={title} title={title} entries={entries} currency={currency}/>)}</div><section className="admin-panel"><h2>Financial summary</h2><table><tbody><tr><th>Gross rental volume</th><td>{formatMoney(volume)}</td></tr><tr><th>Platform commission revenue</th><td>{formatMoney(revenue)}</td></tr><tr><th>Owner payouts</th><td>{formatMoney(ownerPayouts)}</td></tr><tr><th>Operating expenses</th><td>{formatMoney(expenseTotal)}</td></tr><tr><th>Net operating profit</th><td>{formatMoney(revenue - expenseTotal)}</td></tr><tr><th>Deposits held (excluded from revenue)</th><td>{formatMoney(metrics.depositsHeld)}</td></tr></tbody></table></section><p>Reports are calculated from collected transaction and expense data. Deposits are tracked separately and excluded from revenue.</p></div>
}

function BarsPanel({ title, entries, currency }) {
  const max = Math.max(1, ...entries.map(([, value]) => value))
  return <section className="admin-panel"><h2>{title}</h2><div className="admin-bars">{entries.map(([label, value]) => <div key={label}><span style={{ height: `${Math.max(3, value / max * 100)}%` }}/><b>{currency ? formatMoney(value) : value}</b><small>{label}</small></div>)}{!entries.length && <p>No records in this period.</p>}</div></section>
}

