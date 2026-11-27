import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { AlertTriangle, Check, ClipboardCheck, RotateCcw, ScanLine, ShieldAlert } from 'lucide-react'
import { QRCodeSVG } from 'qrcode.react'
import {
  heldDepositTotal,
  isAvailableForDates,
  OWNERSHIP_TYPES,
  ownershipTypeLabel,
  rentalFinancialSummary,
} from '../data/demoState'
import { useDemo } from '../context/DemoContext'
import {
  activityEntry,
  dateOnly,
  formatMoney,
  makeReference,
  notificationEntry,
  StatusPill,
  userName,
} from './shared'

const incidentCategories = [
  'Unreturned equipment',
  'Late return',
  'Suspected damage',
  'Unresolved reservation',
  'Other',
]

const incidentStatuses = [
  'Under Internal Review',
  'Awaiting Student Response',
  'Pending Resolution',
  'For Administrative Referral',
  'Resolved',
]

function PageIntro({ label, title, description }) {
  return <header className="feature-page-intro"><div className="eyebrow">{label}</div><h1>{title}</h1>{description && <p>{description}</p>}</header>
}

function Stat({ label, value, note }) {
  return <article className="ops-stat"><span>{label}</span><b>{value}</b>{note && <small>{note}</small>}</article>
}

function DemoWarning({ children }) {
  return <p className="demo-warning">{children}</p>
}

export function BoothOperations({ initialTab = 'Overview' }) {
  const { state, updateAdminState, resetDemo, storageError } = useDemo()
  const setState = updateAdminState
  const [tab, setTab] = useState(initialTab)
  const [scanCode, setScanCode] = useState('')
  const [scannedCode, setScannedCode] = useState('')
  const [scanError, setScanError] = useState('')
  const [pickupCondition, setPickupCondition] = useState('Acceptable')
  const [inspectionCondition, setInspectionCondition] = useState('Returned in acceptable condition')
  const [inspectionNotes, setInspectionNotes] = useState('')
  const [incidentForm, setIncidentForm] = useState({
    reservationId: state.reservations[0]?.id || '',
    category: incidentCategories[0],
    description: '',
  })
  const [incidentMessage, setIncidentMessage] = useState('')
  const [backupChoices, setBackupChoices] = useState({})
  const [notice, setNotice] = useState('')

  const today = dateOnly()
  const scannedItem = state.equipment.find((item) =>
    item.equipmentCode.toLowerCase() === scannedCode.toLowerCase() ||
    item.qrCode.toLowerCase() === scannedCode.toLowerCase() ||
    item.id.toLowerCase() === scannedCode.toLowerCase()
  )
  const scannedReservation = scannedItem && state.reservations.find((reservation) =>
    reservation.equipmentId === scannedItem.id &&
    ['Approved', 'Reserved', 'Awaiting Booth Handover', 'Currently Rented'].includes(reservation.reservationStatus)
  )
  const scheduledPickups = state.reservations.filter((reservation) => reservation.startDate === today && reservation.reservationStatus === 'Approved').length
  const scheduledReturns = state.reservations.filter((reservation) => reservation.returnDate === today && reservation.reservationStatus === 'Currently Rented').length
  const pendingReservations = state.reservations.filter((reservation) => ['Reservation Pending', 'Backup Proposed'].includes(reservation.reservationStatus)).length
  const pendingPayments = state.transactions.filter((transaction) => ['Unpaid', 'Payment Submitted', 'Awaiting Booth Verification'].includes(transaction.status)).length
  const currentlyRented = state.reservations.filter((reservation) => reservation.reservationStatus === 'Currently Rented').length
  const pendingInspections = state.reservations.filter((reservation) => reservation.reservationStatus === 'Currently Rented').length
  const backupEquipment = state.equipment.filter((item) => item.source === 'organization')
  const financials = rentalFinancialSummary(state.reservations, state.transactions, state.expenses || [])
  const depositsHeld = heldDepositTotal(state.reservations, state.transactions)

  const verifyPayment = (transactionId) => {
    const transaction = state.transactions.find((entry) => entry.id === transactionId)
    if (!transaction || !['Unpaid', 'Payment Submitted', 'Awaiting Booth Verification'].includes(transaction.status)) return
    const now = new Date().toISOString()
    setState((previous) => ({
      ...previous,
      transactions: previous.transactions.map((entry) => entry.id === transactionId
        ? { ...entry, status: 'Held by CTRL + RENT', paymentStatus: 'Held by CTRL + RENT', rentalFeeStatus: 'Held', depositStatus: 'Held', verifiedAt: now }
        : entry),
      reservations: previous.reservations.map((entry) => entry.id === transaction.reservationId
        ? { ...entry, paymentStatus: 'Held by CTRL + RENT', rentalFeeStatus: 'Held', depositStatus: 'Held' }
        : entry),
      notifications: [notificationEntry('booth-team', `Payment for ${transaction.reservationId} was verified and recorded as held.`), ...previous.notifications],
      activity: [activityEntry('Payment received by booth', transaction.reservationId, `Payment ${transaction.id} was recorded as held by CTRL + RENT.`), ...previous.activity],
    }))
  }

  const changeReservation = (reservationId, reservationStatus) => {
    const reservation = state.reservations.find((entry) => entry.id === reservationId)
    if (!reservation) return
    setState((previous) => {
      const activeOtherReservation = previous.reservations.some((entry) =>
        entry.id !== reservationId &&
        entry.equipmentId === reservation.equipmentId &&
        !['Rejected', 'Cancelled', 'Completed'].includes(entry.reservationStatus)
      )
      const nextItemStatus = reservationStatus === 'Rejected' || reservationStatus === 'Cancelled'
        ? activeOtherReservation ? 'Reservation Pending' : 'Available'
        : reservationStatus === 'Approved' ? 'Reserved' : 'Temporarily Unavailable'
      return {
        ...previous,
        reservations: previous.reservations.map((entry) => entry.id === reservationId ? { ...entry, reservationStatus } : entry),
        equipment: previous.equipment.map((item) => item.id === reservation.equipmentId ? { ...item, currentStatus: nextItemStatus } : item),
        notifications: [notificationEntry(reservation.renterId, `Reservation ${reservationId} is now ${reservationStatus}.`), notificationEntry(reservation.ownerId, `Reservation ${reservationId} is now ${reservationStatus}.`), ...previous.notifications],
        activity: [activityEntry(`Reservation ${reservationStatus.toLowerCase()}`, reservationId, `Booth staff updated the reservation status.`), ...previous.activity],
      }
    })
  }

  const markLenderUnavailable = (reservationId) => {
    changeReservation(reservationId, 'Lender Unavailable')
    setNotice('Lender marked unavailable. Choose a compatible backup and send the proposal to the renter for confirmation.')
  }

  const proposeBackup = (reservation) => {
    const backupId = backupChoices[reservation.id]
    const backup = state.equipment.find((item) => item.id === backupId)
    if (!backup || backup.source !== 'organization' || backup.category !== state.equipment.find((item) => item.id === reservation.equipmentId)?.category) {
      setNotice('Choose an available backup item in the same category.')
      return
    }
    if (!isAvailableForDates(state, backup, reservation.startDate, reservation.returnDate)) {
      setNotice('That backup item is not available for the requested dates.')
      return
    }
    setState((previous) => ({
      ...previous,
      reservations: previous.reservations.map((entry) => entry.id === reservation.id
        ? { ...entry, reservationStatus: 'Backup Proposed', backupEquipmentId: backup.id }
        : entry),
      notifications: [notificationEntry(reservation.renterId, `A backup replacement (${backup.name}) was proposed for reservation ${reservation.id}. Please accept or decline it in your dashboard.`), ...previous.notifications],
      activity: [activityEntry('Backup equipment proposed', reservation.id, `${backup.name} was proposed to the renter. The booking will not change until they accept.`), ...previous.activity],
    }))
    setNotice('Backup proposal sent. The renter must accept before the reservation is reassigned.')
  }

  const markEquipmentUnavailable = (item) => {
    const nextStatus = item.currentStatus === 'Temporarily Unavailable' ? 'Available' : 'Temporarily Unavailable'
    setState((previous) => ({
      ...previous,
      equipment: previous.equipment.map((entry) => entry.id === item.id ? { ...entry, currentStatus: nextStatus, availability: nextStatus === 'Available' } : entry),
      activity: [activityEntry('Equipment availability changed', item.equipmentCode, `${item.name} marked ${nextStatus}.`), ...previous.activity],
    }))
  }

  const markRefundable = (reservation) => {
    if (reservation.reservationStatus !== 'Completed' || reservation.depositStatus !== 'Held') return
    setState((previous) => ({
      ...previous,
      reservations: previous.reservations.map((entry) => entry.id === reservation.id ? { ...entry, depositStatus: 'Eligible for Refund' } : entry),
      transactions: previous.transactions.map((entry) => entry.reservationId === reservation.id ? { ...entry, status: 'Refund Pending', depositStatus: 'Eligible for Refund' } : entry),
      activity: [activityEntry('Deposit eligible for refund', reservation.id, 'Deposit refund is pending staff processing after an acceptable return inspection.'), ...previous.activity],
    }))
  }

  const processRefund = (reservation) => {
    if (!['Refund Pending', 'Eligible for Refund'].includes(reservation.depositStatus)) return
    setState((previous) => ({
      ...previous,
      reservations: previous.reservations.map((entry) => entry.id === reservation.id ? { ...entry, depositStatus: 'Refunded' } : entry),
      transactions: previous.transactions.map((entry) => entry.reservationId === reservation.id ? { ...entry, status: 'Refunded', depositStatus: 'Refunded', refundedAt: new Date().toISOString() } : entry),
      activity: [activityEntry('Simulated deposit refund', reservation.id, `The ${formatMoney(reservation.deposit)} deposit was marked refunded in the demo.`), ...previous.activity],
    }))
  }

  const releaseRentalFee = (reservation) => {
    const ownershipType = reservation.ownershipType
    if (reservation.reservationStatus !== 'Completed' || ownershipType === OWNERSHIP_TYPES.COMPANY || reservation.payoutStatus === 'Paid') return
    const payout = ownershipType === OWNERSHIP_TYPES.STAFF ? reservation.staffOwnerEarnings : reservation.ownerEarnings
    const now = new Date().toISOString()
    setState((previous) => ({
      ...previous,
      reservations: previous.reservations.map((entry) => entry.id === reservation.id ? { ...entry, payoutStatus: 'Paid', rentalFeeStatus: 'Released to Equipment Owner', payoutAt: now } : entry),
      transactions: previous.transactions.map((entry) => entry.reservationId === reservation.id ? { ...entry, payoutStatus: 'Paid', rentalFeeStatus: 'Released to Equipment Owner', payoutAt: now } : entry),
      activity: [activityEntry(ownershipType === OWNERSHIP_TYPES.STAFF ? 'Staff payout released' : 'Peer owner payout released', reservation.id, `${formatMoney(payout)} was recorded as paid to ${reservation.ownerName || userName(state, reservation.ownerId)} in the demo.`), ...previous.activity],
    }))
  }

  const scanEquipment = (event) => {
    event.preventDefault()
    const value = scanCode.trim()
    const match = state.equipment.find((item) =>
      [item.qrCode, item.equipmentCode, item.id].some((code) => code.toLowerCase() === value.toLowerCase())
    )
    if (!match) {
      setScannedCode('')
      setScanError('No matching equipment ID was found. Check the printed code and try again.')
      return
    }
    setScannedCode(match.equipmentCode)
    setScanError('')
  }

  const confirmPickup = () => {
    if (!scannedItem || !scannedReservation) return
    if (scannedReservation.reservationStatus !== 'Approved' && scannedReservation.reservationStatus !== 'Reserved') {
      setScanError('Pickup is only available after the reservation has been approved.')
      return
    }
    if (scannedReservation.paymentStatus !== 'Held by CTRL + RENT') {
      setScanError('Verify the payment at the booth before confirming pickup.')
      return
    }
    const now = new Date().toISOString()
    const inspection = {
      id: makeReference('INSP'),
      equipmentId: scannedItem.id,
      reservationId: scannedReservation.id,
      type: 'Pickup',
      condition: pickupCondition,
      notes: inspectionNotes,
      timestamp: now,
      staffName: 'CTRL + RENT Booth Team',
    }
    setState((previous) => ({
      ...previous,
      reservations: previous.reservations.map((entry) => entry.id === scannedReservation.id ? { ...entry, reservationStatus: 'Currently Rented', pickupTimestamp: now } : entry),
      equipment: previous.equipment.map((entry) => entry.id === scannedItem.id ? { ...entry, currentStatus: 'Currently Rented', custodyHistory: [{ timestamp: now, description: `${new Date(now).toLocaleTimeString()} — Equipment scanned and released to renter.` }, ...entry.custodyHistory] } : entry),
      inspections: [inspection, ...previous.inspections],
      activity: [activityEntry('Pickup confirmed', scannedReservation.id, `${scannedItem.equipmentCode} was scanned and handed to the renter after condition inspection.`), ...previous.activity],
    }))
    setScanError('')
    setNotice(`Pickup confirmed for ${scannedItem.equipmentCode}. Custody timestamp recorded locally.`)
  }

  const confirmReturn = () => {
    if (!scannedItem || !scannedReservation || scannedReservation.reservationStatus !== 'Currently Rented') return
    const now = new Date().toISOString()
    const acceptable = inspectionCondition === 'Returned in acceptable condition'
    const inspection = {
      id: makeReference('INSP'),
      equipmentId: scannedItem.id,
      reservationId: scannedReservation.id,
      type: 'Return',
      condition: inspectionCondition,
      notes: inspectionNotes,
      timestamp: now,
      staffName: 'CTRL + RENT Booth Team',
    }
    const incident = acceptable ? null : {
      id: makeReference('INC'),
      reservationId: scannedReservation.id,
      equipmentId: scannedItem.id,
      category: 'Suspected damage',
      description: inspectionNotes || 'Return inspection requires further review.',
      status: 'Under Internal Review',
      timestamp: now,
    }
    setState((previous) => ({
      ...previous,
      reservations: previous.reservations.map((entry) => entry.id === scannedReservation.id ? {
        ...entry,
        reservationStatus: acceptable ? 'Completed' : 'Requires Review',
        transactionStatus: acceptable ? 'Completed' : entry.transactionStatus,
        payoutStatus: acceptable && entry.ownershipType === OWNERSHIP_TYPES.COMPANY ? 'Not Applicable' : acceptable ? 'Pending' : entry.payoutStatus,
        depositStatus: acceptable ? 'Refund Pending' : 'Held',
        returnTimestamp: now,
      } : entry),
      equipment: previous.equipment.map((entry) => entry.id === scannedItem.id ? {
        ...entry,
        currentStatus: acceptable ? 'Returned' : 'Requires Review',
        custodyHistory: [{ timestamp: now, description: `${new Date(now).toLocaleTimeString()} — Return inspection completed: ${inspectionCondition}.` }, ...entry.custodyHistory],
      } : entry),
      transactions: previous.transactions.map((entry) => entry.reservationId === scannedReservation.id ? {
        ...entry,
        status: acceptable ? 'Refund Pending' : 'Held by CTRL + RENT',
        transactionStatus: acceptable ? 'Completed' : entry.transactionStatus,
        payoutStatus: acceptable && entry.ownershipType === OWNERSHIP_TYPES.COMPANY ? 'Not Applicable' : acceptable ? 'Pending' : entry.payoutStatus,
        depositStatus: acceptable ? 'Refund Pending' : 'Held',
      } : entry),
      inspections: [inspection, ...previous.inspections],
      incidents: incident ? [incident, ...previous.incidents] : previous.incidents,
      activity: [activityEntry(acceptable ? 'Return inspection complete' : 'Return requires review', scannedReservation.id, acceptable ? 'Deposit marked eligible for simulated refund.' : 'The deposit remains held while the issue is reviewed; no automatic deduction or liability decision was made.'), ...previous.activity],
    }))
    setScanError('')
    setNotice(acceptable
      ? 'Return recorded. The deposit is eligible for staff review and a simulated refund.'
      : 'Return flagged for review. The deposit remains held; this is not a finding of liability.')
  }

  const createIncident = (event) => {
    event.preventDefault()
    const reservation = state.reservations.find((entry) => entry.id === incidentForm.reservationId)
    if (!reservation || !incidentForm.description.trim()) {
      setIncidentMessage('Choose a related reservation and enter a description.')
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
    setState((previous) => ({
      ...previous,
      incidents: [incident, ...previous.incidents],
      activity: [activityEntry('Incident report created', incident.id, `${incident.category} recorded for ${reservation.id}.`), ...previous.activity],
    }))
    setIncidentForm({ ...incidentForm, description: '' })
    setIncidentMessage(`Report ${incident.id} created for internal review.`)
  }

  const updateIncidentStatus = (incidentId, status) => {
    setState((previous) => ({
      ...previous,
      incidents: previous.incidents.map((incident) => incident.id === incidentId ? { ...incident, status } : incident),
      activity: [activityEntry('Incident status updated', incidentId, `Status changed to ${status}.`), ...previous.activity],
    }))
  }

  const confirmReset = () => {
    if (window.confirm('Reset all local demo data to the original sample state? This clears saved reservations, users, listings and reports in this browser.')) {
      resetDemo()
      setScannedCode('')
      setScanCode('')
      setNotice('Demo data restored to the original sample state.')
      setTab('Overview')
    }
  }

  const eligibleBackups = (reservation) => {
    const original = state.equipment.find((item) => item.id === reservation.equipmentId)
    return state.equipment.filter((item) =>
      item.source === 'organization' &&
      item.category === original?.category &&
      item.id !== original?.id &&
      isAvailableForDates(state, item, reservation.startDate, reservation.returnDate)
    )
  }

  const activeCases = useMemo(() => state.incidents.filter((incident) => incident.status !== 'Resolved'), [state.incidents])

  return (
    <main className="feature-page admin-page">
      <PageIntro label="CTRL + RENT · Booth operations" title="Campus equipment control desk." description="Reservations, payments, handovers, inspections and incident records — all simulated in this browser."/>
      <div className="admin-toolbar"><span className="demo-mode-chip">DEMO MODE · Local data only</span><button className="button button-outline" onClick={confirmReset}><RotateCcw size={15}/> Reset demo data</button></div>
      {storageError && <p className="form-error storage-warning" role="alert">{storageError}</p>}
      {notice && <p className="status-note" role="status">{notice}</p>}
      <div className="admin-layout">
        <aside className="admin-sidebar">
          <nav aria-label="Booth operations">{['Overview', 'Reservations', 'Payments', 'Equipment', 'QR Scanner', 'Disputes', 'Backup Inventory', 'Incident Reports'].map((name) => <button className={tab === name ? 'active' : ''} key={name} onClick={() => { setTab(name); setNotice('') }}>{name}</button>)}</nav>
          <Link className="text-link" to="/dashboard">Student dashboard →</Link>
        </aside>
        <section className="admin-content">
          {tab === 'Overview' && <>
            <div className="admin-section-heading"><div><div className="eyebrow">Daily operations</div><h2>Overview</h2></div><span>{today}</span></div>
            <div className="ops-stats-grid">
              <Stat label="Today's pickups" value={scheduledPickups}/>
              <Stat label="Today's returns" value={scheduledReturns}/>
              <Stat label="Pending reservations" value={pendingReservations}/>
              <Stat label="Payments to verify" value={pendingPayments}/>
              <Stat label="Equipment rented" value={currentlyRented}/>
              <Stat label="Pending inspections" value={pendingInspections}/>
            </div>
            <section className="financial-widget">
              <header><div><div className="eyebrow">Fictional values · held funds are not income</div><h3>Booth financial snapshot</h3></div><span>SIMULATED</span></header>
              <div><span>TOTAL RENTAL VOLUME · COMPLETED</span><b>{formatMoney(financials.totalRentalVolume)}</b><StatusPill value="Collected"/></div>
              <div><span>PLATFORM COMMISSION · PEER OWNED</span><b>{formatMoney(financials.platformCommissionRevenue)}</b><StatusPill value="Earned"/></div>
              <div><span>STAFF EQUIPMENT EARNINGS</span><b>{formatMoney(financials.staffEquipmentEarnings)}</b><StatusPill value="100% to staff owner"/></div>
              <div><span>COMPANY-OWNED EQUIPMENT REVENUE</span><b>{formatMoney(financials.companyOwnedEquipmentRevenue)}</b><StatusPill value="Company revenue"/></div>
              <div className="financial-total"><span>SECURITY DEPOSITS HELD</span><b>{formatMoney(depositsHeld)}</b></div>
              <div className="financial-status"><Link to="/admin/reports">View financial reports →</Link></div>
            </section>
            <div className="admin-two-column">
              <section className="dashboard-block"><header><h2>Awaiting owner decisions</h2><button className="text-link" onClick={() => setTab('Reservations')}>View all</button></header>{state.reservations.filter((reservation) => reservation.reservationStatus === 'Reservation Pending').slice(0, 4).map((reservation) => <p className="notification-row" key={reservation.id}><b>{reservation.id}</b> · {reservation.equipmentName} · {userName(state, reservation.ownerId)}</p>)}{!pendingReservations && <p>No pending reservation requests.</p>}</section>
              <section className="dashboard-block"><header><h2>Recent booth activity</h2></header>{state.activity.slice(0, 5).map((entry) => <p className="notification-row" key={entry.id}>{entry.action}<small>{entry.description}</small></p>)}</section>
            </div>
          </>}

          {tab === 'Reservations' && <>
            <div className="admin-section-heading"><div><div className="eyebrow">Reservation management</div><h2>Bookings and handovers</h2></div></div>
            <div className="table-scroll"><table><thead><tr><th>Reservation</th><th>Equipment / ID</th><th>Renter · Lender</th><th>Rental window</th><th>Payment</th><th>Status</th><th>Actions</th></tr></thead><tbody>{state.reservations.map((reservation) => <tr key={reservation.id}><td>{reservation.id}<small>{formatMoney(reservation.totalCost)}</small></td><td>{reservation.equipmentName}<small>{reservation.equipmentCode}</small></td><td>{userName(state, reservation.renterId)}<small>{userName(state, reservation.ownerId)}</small></td><td>{reservation.startDate}<small>to {reservation.returnDate}</small></td><td><StatusPill value={reservation.paymentStatus}/></td><td><StatusPill value={reservation.reservationStatus}/></td><td className="table-actions">{reservation.reservationStatus === 'Reservation Pending' && <><button onClick={() => changeReservation(reservation.id, 'Rejected')}>Reject</button><button onClick={() => changeReservation(reservation.id, 'Approved')}>Approve</button></>}{['Approved', 'Reserved'].includes(reservation.reservationStatus) && <button onClick={() => markLenderUnavailable(reservation.id)}>Lender unavailable</button>}{reservation.reservationStatus === 'Lender Unavailable' && <div className="backup-select"><select aria-label={`Backup for ${reservation.id}`} value={backupChoices[reservation.id] || ''} onChange={(event) => setBackupChoices({ ...backupChoices, [reservation.id]: event.target.value })}><option value="">Select backup</option>{eligibleBackups(reservation).map((backup) => <option key={backup.id} value={backup.id}>{backup.name} · {backup.equipmentCode}</option>)}</select><button onClick={() => proposeBackup(reservation)}>Propose</button></div>}{reservation.reservationStatus === 'Backup Proposed' && <span>Waiting for renter</span>}{['Currently Rented', 'Requires Review'].includes(reservation.reservationStatus) && <button onClick={() => { setScanCode(reservation.equipmentCode); setScannedCode(reservation.equipmentCode); setTab('QR Scanner') }}>Open scanner</button>}</td></tr>)}</tbody></table></div>
            <DemoWarning>Approve/reject controls demonstrate lender and booth review. They do not create legally binding agreements.</DemoWarning>
          </>}

          {tab === 'Payments' && <>
            <div className="admin-section-heading"><div><div className="eyebrow">Payment management</div><h2>Transactions and held funds</h2></div></div>
            <div className="table-scroll"><table><thead><tr><th>Transaction</th><th>Reservation</th><th>Equipment / ownership</th><th>Owner</th><th>Method / reference</th><th>Total</th><th>Rental fee</th><th>Deposit</th><th>Payout</th><th>Actions</th></tr></thead><tbody>{state.transactions.map((transaction) => { const reservation = state.reservations.find((entry) => entry.id === transaction.reservationId); const collected = ['Held by CTRL + RENT', 'Refund Pending', 'Refunded'].includes(transaction.status); const ownershipType = reservation?.ownershipType; return <tr key={transaction.id}><td>{transaction.id}<small>{new Date(transaction.timestamp).toLocaleString()}</small></td><td>{transaction.reservationId}</td><td>{transaction.equipmentName || reservation?.equipmentName}<small>{ownershipTypeLabel(transaction.ownershipType ?? reservation?.ownershipType)}</small></td><td>{transaction.ownerName || reservation?.ownerName}<small>{transaction.ownerId || reservation?.ownerId}</small></td><td>{transaction.method}<small>{transaction.reference}</small></td><td>{formatMoney(transaction.amount)}</td><td>{transaction.rentalFeeStatus || (collected ? 'Held' : 'Awaiting Collection')}</td><td><StatusPill value={transaction.depositStatus || (collected ? 'Held' : 'Awaiting Collection')}/></td><td>{transaction.payoutStatus || reservation?.payoutStatus}</td><td className="table-actions">{['Unpaid', 'Payment Submitted', 'Awaiting Booth Verification'].includes(transaction.status) && <button onClick={() => verifyPayment(transaction.id)}>Mark received / verify</button>}{reservation?.reservationStatus === 'Completed' && reservation.depositStatus === 'Held' && <button onClick={() => markRefundable(reservation)}>Mark deposit refundable</button>}{['Refund Pending', 'Eligible for Refund'].includes(reservation?.depositStatus) && transaction.depositStatus !== 'Refunded' && <button onClick={() => processRefund(reservation)}>Record simulated refund</button>}{reservation?.reservationStatus === 'Completed' && ownershipType !== OWNERSHIP_TYPES.COMPANY && reservation.payoutStatus !== 'Paid' && <button onClick={() => releaseRentalFee(reservation)}>{ownershipType === OWNERSHIP_TYPES.STAFF ? 'Record staff payout' : 'Record peer payout'}</button>}<StatusPill value={transaction.paymentStatus || transaction.status}/></td></tr>})}</tbody></table></div>
            <DemoWarning>GCash, Maya and cash are simulations. The booth does not hold real funds or process transfers. Refund and owner payout controls only update demo records.</DemoWarning>
          </>}

          {tab === 'Equipment' && <>
            <div className="admin-section-heading"><div><div className="eyebrow">Equipment management</div><h2>Inventory and custody</h2></div></div>
            <div className="table-scroll"><table><thead><tr><th>Item / ID</th><th>Ownership type</th><th>Owner / account</th><th>Status</th><th>Current reservation</th><th>Latest custody event</th><th>Latest inspection</th><th>Actions</th></tr></thead><tbody>{state.equipment.map((item) => { const reservation = state.reservations.find((entry) => entry.equipmentId === item.id && !['Rejected', 'Cancelled', 'Completed'].includes(entry.reservationStatus)); const inspection = state.inspections.find((entry) => entry.equipmentId === item.id); return <tr key={item.id}><td>{item.name}<small>{item.equipmentCode}</small></td><td>{ownershipTypeLabel(item.ownershipType ?? item.source)}</td><td>{item.ownerName || userName(state, item.ownerId)}<small>{item.ownerId}</small></td><td><StatusPill value={item.currentStatus}/></td><td>{reservation?.id || '—'}</td><td>{item.custodyHistory[0]?.description || 'No handover yet'}</td><td>{inspection ? `${inspection.type}: ${inspection.condition}` : 'No inspection yet'}</td><td>{['Available', 'Returned', 'Temporarily Unavailable'].includes(item.currentStatus) && <button onClick={() => markEquipmentUnavailable(item)}>{item.currentStatus === 'Temporarily Unavailable' ? 'Mark available' : 'Mark unavailable'}</button>}</td></tr>})}</tbody></table></div>
            <div className="custody-records"><h3>Custody history</h3>{state.equipment.filter((item) => item.custodyHistory.length).map((item) => <details key={item.id}><summary>{item.equipmentCode} · {item.name} · {item.custodyHistory.length} record(s)</summary>{item.custodyHistory.map((entry, index) => <p key={`${entry.timestamp}-${index}`}>{new Date(entry.timestamp).toLocaleString()} — {entry.description}</p>)}</details>)}{!state.equipment.some((item) => item.custodyHistory.length) && <p>No custody events yet. Use QR Scanner to record a pickup or return.</p>}</div>
          </>}

          {tab === 'QR Scanner' && <>
            <div className="admin-section-heading"><div><div className="eyebrow">Manual scan fallback · camera-free demo</div><h2>QR scanner</h2></div></div>
            <div className="scanner-layout">
              <section className="scanner-frame"><div className="scanner-corners"><ScanLine size={52}/></div><p>Enter an equipment ID or QR value</p><form className="scanner-input" onSubmit={scanEquipment}><input value={scanCode} onChange={(event) => setScanCode(event.target.value)} placeholder="CR-CAM-001 or CRT-241"/><button className="button dark" type="submit">Simulate scan</button></form>{scanError && <p className="form-error" role="alert">{scanError}</p>}</section>
              {scannedItem && <section className="scanner-result feature-panel"><header><div><div className="eyebrow">Equipment match</div><h3>{scannedItem.name}</h3></div><QRCodeSVG value={scannedItem.qrCode} size={88} title={`Equipment QR ${scannedItem.equipmentCode}`}/></header><div className="feature-summary-grid"><span>Equipment ID</span><b>{scannedItem.equipmentCode}</b><span>Owner</span><b>{userName(state, scannedItem.ownerId)}</b><span>Custody status</span><StatusPill value={scannedItem.currentStatus}/><span>Reservation</span><b>{scannedReservation?.id || 'No active reservation'}</b>{scannedReservation && <><span>Renter / lender</span><b>{userName(state, scannedReservation.renterId)} / {userName(state, scannedReservation.ownerId)}</b><span>Payment</span><StatusPill value={scannedReservation.paymentStatus}/></>}</div>
                {scannedReservation?.reservationStatus && ['Approved', 'Reserved'].includes(scannedReservation.reservationStatus) && <div className="inspection-controls"><label>Pickup condition<select value={pickupCondition} onChange={(event) => setPickupCondition(event.target.value)}><option>Acceptable</option><option>Requires further inspection</option></select></label><label>Condition notes<textarea value={inspectionNotes} onChange={(event) => setInspectionNotes(event.target.value)} placeholder="Document visible condition at handover"/></label><button className="button lime" disabled={scannedReservation.paymentStatus !== 'Held by CTRL + RENT'} onClick={confirmPickup}>Confirm pickup</button>{scannedReservation.paymentStatus !== 'Held by CTRL + RENT' && <small>Verify payment before handover.</small>}</div>}
                {scannedReservation?.reservationStatus === 'Currently Rented' && <div className="inspection-controls"><label>Return condition<select value={inspectionCondition} onChange={(event) => setInspectionCondition(event.target.value)}><option>Returned in acceptable condition</option><option>Requires further inspection</option></select></label><label>Inspection notes<textarea value={inspectionNotes} onChange={(event) => setInspectionNotes(event.target.value)} placeholder="Record observations. Do not assign liability."/></label><button className="button lime" onClick={confirmReturn}>Confirm return inspection</button></div>}
                <DemoWarning>Local demonstration only: these timestamps and condition records are not tamper-proof custody evidence.</DemoWarning>
              </section>}
            </div>
            <div className="qr-inventory-grid">{state.equipment.slice(0, 12).map((item) => <button key={item.id} onClick={() => { setScanCode(item.equipmentCode); setScannedCode(item.equipmentCode); setScanError('') }}><QRCodeSVG value={item.qrCode} size={56}/><b>{item.equipmentCode}</b><small>{item.name}</small></button>)}</div>
          </>}

          {tab === 'Disputes' && <>
            <div className="admin-section-heading"><div><div className="eyebrow">Dispute management</div><h2>Cases requiring attention</h2></div></div>
            <div className="policy-notice"><ShieldAlert/><p>Cases are reviewed fairly. No automatic deposit deduction, fault finding or student liability decision is made by this prototype.</p></div>
            {activeCases.map((incident) => <article className="incident-card" key={incident.id}><div><span className="eyebrow">{incident.id} · {incident.category}</span><h3>{incident.description}</h3><p>Reservation {incident.reservationId} · {state.equipment.find((item) => item.id === incident.equipmentId)?.equipmentCode}</p></div><StatusPill value={incident.status}/></article>)}
            {state.reservations.filter((reservation) => ['Requires Review', 'Lender Unavailable'].includes(reservation.reservationStatus)).map((reservation) => <article className="incident-card" key={reservation.id}><div><span className="eyebrow">{reservation.id} · Reservation attention</span><h3>{reservation.equipmentName}</h3><p>{reservation.reservationStatus} · {reservation.startDate} — {reservation.returnDate}</p></div><StatusPill value={reservation.reservationStatus}/></article>)}
            {!activeCases.length && !state.reservations.some((reservation) => ['Requires Review', 'Lender Unavailable'].includes(reservation.reservationStatus)) && <div className="empty-state"><Check/><h3>No open cases</h3><p>Incident records will appear here for staff review.</p></div>}
            <p className="demo-warning">Potential referrals are subject to official university processes. CTRL + RENT cannot impose university disciplinary sanctions.</p>
          </>}

          {tab === 'Backup Inventory' && <>
            <div className="admin-section-heading"><div><div className="eyebrow">CTRL + RENT owned inventory</div><h2>Backup equipment</h2></div></div>
            <div className="table-scroll"><table><thead><tr><th>Equipment</th><th>Equipment ID</th><th>Category</th><th>Availability</th><th>Backup inventory status</th></tr></thead><tbody>{backupEquipment.map((item) => <tr key={item.id}><td>{item.name}</td><td>{item.equipmentCode}</td><td>{item.category}</td><td><StatusPill value={item.currentStatus}/></td><td>{item.currentStatus === 'Available' ? 'Ready for allocation' : item.currentStatus}</td></tr>)}</tbody></table></div>
            <h3 className="subsection-title">Lender-unavailable reservations</h3>
            {state.reservations.filter((reservation) => ['Lender Unavailable', 'Backup Proposed'].includes(reservation.reservationStatus)).map((reservation) => <div className="backup-row" key={reservation.id}><div><b>{reservation.id}</b><span>{reservation.equipmentName} · {reservation.reservationStatus}</span><small>{reservation.startDate} — {reservation.returnDate}</small></div>{reservation.reservationStatus === 'Lender Unavailable' && <div className="backup-select"><select value={backupChoices[reservation.id] || ''} onChange={(event) => setBackupChoices({ ...backupChoices, [reservation.id]: event.target.value })}><option value="">Choose same-category backup</option>{eligibleBackups(reservation).map((item) => <option key={item.id} value={item.id}>{item.name} · {item.equipmentCode}</option>)}</select><button className="button lime" onClick={() => proposeBackup(reservation)}>Use backup equipment</button></div>}{reservation.reservationStatus === 'Backup Proposed' && <StatusPill value="Waiting for renter"/>}</div>)}
            {!state.reservations.some((reservation) => ['Lender Unavailable', 'Backup Proposed'].includes(reservation.reservationStatus)) && <p>No backup allocation is currently needed.</p>}
            <DemoWarning>Backups are only proposed to the renter. Reassignment occurs after the renter confirms the alternative.</DemoWarning>
          </>}

          {tab === 'Incident Reports' && <>
            <div className="admin-section-heading"><div><div className="eyebrow">Local records · non-disciplinary</div><h2>Incident reports</h2></div></div>
            <form className="feature-panel incident-form" onSubmit={createIncident}>
              <h3>Create a sample report</h3>
              <div className="form-grid"><label>Related reservation<select required value={incidentForm.reservationId} onChange={(event) => setIncidentForm({ ...incidentForm, reservationId: event.target.value })}>{state.reservations.map((reservation) => <option key={reservation.id} value={reservation.id}>{reservation.id} · {reservation.equipmentName}</option>)}</select></label><label>Incident category<select value={incidentForm.category} onChange={(event) => setIncidentForm({ ...incidentForm, category: event.target.value })}>{incidentCategories.map((category) => <option key={category}>{category}</option>)}</select></label></div>
              <label>Description<textarea required rows="3" value={incidentForm.description} onChange={(event) => setIncidentForm({ ...incidentForm, description: event.target.value })}/></label>
              {incidentMessage && <p role="status">{incidentMessage}</p>}
              <button className="button dark" type="submit">Create internal report</button>
            </form>
            <div className="table-scroll"><table><thead><tr><th>Incident</th><th>Reservation / equipment</th><th>Category / description</th><th>Date recorded</th><th>Status</th></tr></thead><tbody>{state.incidents.map((incident) => <tr key={incident.id}><td>{incident.id}</td><td>{incident.reservationId}<small>{state.equipment.find((item) => item.id === incident.equipmentId)?.equipmentCode}</small></td><td>{incident.category}<small>{incident.description}</small></td><td>{new Date(incident.timestamp).toLocaleString()}</td><td><select value={incident.status} onChange={(event) => updateIncidentStatus(incident.id, event.target.value)}>{incidentStatuses.map((status) => <option key={status}>{status}</option>)}</select></td></tr>)}</tbody></table></div>
            <div className="policy-notice"><AlertTriangle/><p>Administrative referrals are subject to university policies and proper procedures. This demo makes no finding of guilt, and CTRL + RENT cannot impose university sanctions.</p></div>
          </>}
        </section>
      </div>
      <div className="admin-footer-note"><ClipboardCheck size={15}/> All accounts, payments, inspections, QR scans and custody logs are simulated and stored locally.</div>
    </main>
  )
}
