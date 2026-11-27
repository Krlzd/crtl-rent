import { useEffect, useMemo, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { Check, ChevronDown, Laptop, ShieldCheck } from 'lucide-react'
import { QRCodeSVG } from 'qrcode.react'
import { commissionBreakdown, EMAIL_DOMAINS, SECURITY_DEPOSIT, isAvailableForDates } from '../data/demoState'
import { useDemo } from '../context/DemoContext'
import {
  activityEntry,
  dateOnly,
  formatMoney,
  makeReference,
  notificationEntry,
  rentalDays,
  reservationsForUser,
  reservationItem,
  StatusPill,
} from './shared'

const laptopPolicy = [
  'I understand that I must use the designated guest profile.',
  "I will not access the owner's personal files or accounts.",
  'I will not install unauthorized or pirated software.',
  'I will return the laptop with the guest profile intact.',
]

const rentalAgreement = 'By proceeding with this reservation, I acknowledge my responsibility to return borrowed equipment in accordance with the agreed rental period and condition requirements. Unresolved cases involving unreturned equipment or suspected intentional damage may be referred to the appropriate university office, subject to institutional policies and applicable procedures.'

function PageIntro({ label, title, description }) {
  return (
    <header className="feature-page-intro">
      <div className="eyebrow">{label}</div>
      <h1>{title}</h1>
      {description && <p>{description}</p>}
    </header>
  )
}

function DemoWarning({ children }) {
  return <p className="demo-warning" role="note">{children}</p>
}

export function RegistrationPage() {
  const navigate = useNavigate()
  const { state, setState } = useDemo()
  const [step, setStep] = useState('form')
  const [form, setForm] = useState({ name: '', email: '', password: '', confirm: '' })
  const [code, setCode] = useState('')
  const [error, setError] = useState('')
  const [pendingUser, setPendingUser] = useState(null)

  const register = (event) => {
    event.preventDefault()
    setError('')
    const email = form.email.trim().toLowerCase()
    const allowed = EMAIL_DOMAINS.some((domain) => email.endsWith(`@${domain}`))
    if (!allowed) {
      setError(`Use an approved university email ending in ${EMAIL_DOMAINS.map((domain) => `@${domain}`).join(' or ') }.`)
      return
    }
    if (form.password.length < 8) {
      setError('Use a demo password with at least 8 characters.')
      return
    }
    if (form.password !== form.confirm) {
      setError('The passwords do not match.')
      return
    }
    if (state.users.some((user) => user.email.toLowerCase() === email)) {
      setError('An account already uses this email. Switch to that demo account or reset demo data.')
      return
    }
    setPendingUser({
      id: makeReference('STU'),
      name: form.name.trim(),
      email,
      verified: false,
      role: 'student',
    })
    setStep('verify')
  }

  const verify = (event) => {
    event.preventDefault()
    if (code !== '123456' || !pendingUser) {
      setError('That code is not correct. Use the displayed demo code 123456.')
      return
    }
    const verifiedUser = { ...pendingUser, verified: true }
    setState((previous) => ({
      ...previous,
      users: [...previous.users, verifiedUser],
      currentUserId: verifiedUser.id,
      activity: [activityEntry('Student verified', verifiedUser.id, `${verifiedUser.name} completed simulated email verification.`), ...previous.activity],
    }))
    navigate('/dashboard')
  }

  return (
    <main className="feature-page registration-page">
      <PageIntro
        label="Student access · Demo mode"
        title={step === 'form' ? 'Create a student account.' : 'Verify your university email.'}
        description="Use a permitted university email to try the simulated campus rental workflow."
      />
      {step === 'form' ? (
        <form className="feature-panel feature-form" onSubmit={register}>
          <label>Full name<input required autoComplete="name" value={form.name} onChange={(event) => setForm({ ...form, name: event.target.value })}/></label>
          <label>Institutional email<input required type="email" autoComplete="email" value={form.email} onChange={(event) => setForm({ ...form, email: event.target.value })} placeholder="name@student.example.edu.ph"/></label>
          <div className="form-grid">
            <label>Password<input required type="password" autoComplete="new-password" value={form.password} onChange={(event) => setForm({ ...form, password: event.target.value })}/></label>
            <label>Confirm password<input required type="password" autoComplete="new-password" value={form.confirm} onChange={(event) => setForm({ ...form, confirm: event.target.value })}/></label>
          </div>
          <div className="approved-domains"><b>Demo-approved domains</b>{EMAIL_DOMAINS.map((domain) => <code key={domain}>@{domain}</code>)}</div>
          {error && <p className="form-error" role="alert">{error}</p>}
          <DemoWarning>Domain checks and the code below are simulated. They do not prove student enrollment or email ownership. Real verification needs a backend and an email service. Passwords are checked in this form only and are not saved.</DemoWarning>
          <button className="button lime" type="submit">Continue to verification <ChevronDown size={16}/></button>
        </form>
      ) : (
        <form className="feature-panel feature-form" onSubmit={verify}>
          <div className="verified"><ShieldCheck/> Verification code sent to <b>{pendingUser?.email}</b></div>
          <label>Demo verification code<input autoFocus inputMode="numeric" maxLength={6} value={code} onChange={(event) => setCode(event.target.value)} placeholder="6-digit code"/></label>
          <p className="demo-code">Use demo code <strong>123456</strong></p>
          {error && <p className="form-error" role="alert">{error}</p>}
          <div className="feature-actions">
            <button type="button" className="button button-outline" onClick={() => { setStep('form'); setError('') }}>Back</button>
            <button className="button lime" type="submit">Verify student email <Check size={16}/></button>
          </div>
        </form>
      )}
    </main>
  )
}

export function BookingPage() {
  const { id } = useParams()
  const navigate = useNavigate()
  const { state, setState } = useDemo()
  const item = state.equipment.find((equipmentItem) => equipmentItem.id === id)
  const currentUser = state.users.find((user) => user.id === state.currentUserId)
  const [step, setStep] = useState(0)
  const [startDate, setStartDate] = useState(dateOnly())
  const [returnDate, setReturnDate] = useState(dateOnly())
  const [paymentMethod, setPaymentMethod] = useState('GCash')
  const [privacyChecks, setPrivacyChecks] = useState([])
  const [agreementAcknowledged, setAgreementAcknowledged] = useState(false)
  const [paymentConfirmed, setPaymentConfirmed] = useState(false)
  const [error, setError] = useState('')
  const [createdReservation, setCreatedReservation] = useState(null)
  const paymentReference = useMemo(() => makeReference(paymentMethod.toUpperCase().replace(/\s/g, '')), [paymentMethod])
  useEffect(() => {
    setStep(0)
    setStartDate(dateOnly())
    setReturnDate(dateOnly())
    setPaymentMethod('GCash')
    setPrivacyChecks([])
    setAgreementAcknowledged(false)
    setPaymentConfirmed(false)
    setError('')
    setCreatedReservation(null)
  }, [id])
  const isLaptop = item?.category === 'Laptops'
  const steps = ['Dates', ...(isLaptop ? ['Laptop privacy'] : []), 'Payment', 'Review']
  const paymentStep = isLaptop ? 2 : 1
  const reviewStep = paymentStep + 1
  const days = rentalDays(startDate, returnDate)
  const rentalFee = (item?.pricePerDay || 0) * days
  const deposit = item?.deposit || SECURITY_DEPOSIT
  const dateAvailable = item && isAvailableForDates(state, item, startDate, returnDate)
  const allPrivacyChecked = privacyChecks.length === laptopPolicy.length

  if (!item) return <main className="feature-page"><PageIntro label="Equipment" title="This item is not available."/><Link className="button lime" to="/browse">Back to equipment</Link></main>
  if (createdReservation) {
    return (
      <main className="feature-page">
        <section className="feature-panel booking-complete">
          <div className="success-check"><Check/></div>
          <div className="eyebrow">Reservation submitted · demo</div>
          <h1>Request sent to the lender.</h1>
          <p>Reservation <strong>{createdReservation.id}</strong> is awaiting owner approval.</p>
          <StatusPill value={createdReservation.reservationStatus}/>
          <div className="feature-summary-grid">
            <span>Equipment</span><b>{createdReservation.equipmentName}</b>
            <span>Dates</span><b>{createdReservation.startDate} — {createdReservation.returnDate}</b>
            <span>Payment method</span><b>{createdReservation.paymentMethod}</b>
            <span>Payment status</span><StatusPill value={createdReservation.paymentStatus}/>
            {isLaptop && <><span>Privacy protocol</span><b>LAPTOP PRIVACY PROTOCOL ACKNOWLEDGED</b></>}
          </div>
          <div className="feature-actions">
            <Link className="button lime" to="/dashboard">View dashboard</Link>
            <Link className="button button-outline" to="/admin">Booth operations</Link>
          </div>
        </section>
      </main>
    )
  }

  if (!currentUser?.verified) {
    return (
      <main className="feature-page">
        <PageIntro label="Booking" title="Verify your student account first."/>
        <div className="feature-panel"><p>Reservations are limited to verified demo students.</p><Link className="button lime" to="/register">Register and verify email</Link></div>
      </main>
    )
  }

  const submitReservation = () => {
    setError('')
    if (!isAvailableForDates(state, item, startDate, returnDate)) {
      setError('This item is unavailable for those dates. Choose a different date range.')
      setStep(0)
      return
    }
    if (isLaptop && !allPrivacyChecked) {
      setError('Acknowledge every laptop privacy item before continuing.')
      setStep(1)
      return
    }
    if (!agreementAcknowledged) {
      setError('Acknowledge the rental agreement before submitting.')
      return
    }
    if (paymentMethod !== 'Cash' && !paymentConfirmed) {
      setError('Confirm the simulated payment instructions before submitting.')
      setStep(paymentStep)
      return
    }

    const ownerId = item.ownerId
    const commissionPercent = state.settings?.commissionPercent ?? 10
    const payoutBreakdown = commissionBreakdown(rentalFee, commissionPercent)
    const reservation = {
      id: makeReference('CTR'),
      equipmentId: item.id,
      equipmentName: item.name,
      equipmentCode: item.equipmentCode,
      renterId: currentUser.id,
      ownerId,
      startDate,
      returnDate,
      rentalDays: days,
      rentalFee,
      totalCost: rentalFee + deposit,
      deposit,
      commissionPercent,
      ...payoutBreakdown,
      paymentMethod,
      paymentStatus: paymentMethod === 'Cash' ? 'Unpaid' : 'Awaiting Booth Verification',
      rentalFeeStatus: 'Awaiting Collection',
      depositStatus: 'Awaiting Collection',
      reservationStatus: 'Reservation Pending',
      privacyAcknowledged: isLaptop && allPrivacyChecked,
      agreementAcknowledged,
      backupEquipmentId: null,
      createdAt: new Date().toISOString(),
      pickupTimestamp: null,
      returnTimestamp: null,
    }
    const transaction = {
      id: makeReference('TXN'),
      reservationId: reservation.id,
      amount: reservation.totalCost,
      rentalFee,
      deposit,
      ...payoutBreakdown,
      method: paymentMethod,
      status: reservation.paymentStatus,
      timestamp: new Date().toISOString(),
      reference: paymentMethod === 'Cash' ? `CASH-${reservation.id}` : paymentReference,
      rentalFeeStatus: reservation.rentalFeeStatus,
      depositStatus: reservation.depositStatus,
    }
    const updatedState = {
      ...state,
      reservations: [reservation, ...state.reservations],
      transactions: [transaction, ...state.transactions],
      equipment: state.equipment.map((equipmentItem) =>
        equipmentItem.id === item.id ? { ...equipmentItem, currentStatus: 'Reservation Pending' } : equipmentItem
      ),
      notifications: [
        notificationEntry(ownerId, `New reservation ${reservation.id} is waiting for your response.`),
        notificationEntry('booth-team', `New reservation ${reservation.id} is awaiting booth review.`),
        ...state.notifications,
      ],
      activity: [activityEntry('Reservation submitted', reservation.id, `${currentUser.name} requested ${item.name} for ${days} day(s).`), ...state.activity],
    }
    setState(updatedState)
    setCreatedReservation(reservation)
  }

  return (
    <main className="feature-page booking-flow">
      <div className="booking-progress">
        {steps.map((label, index) => <div className={index <= step ? 'active' : ''} key={label}><span>{index < step ? <Check size={14}/> : index + 1}</span><b>{label}</b></div>)}
      </div>
      <div className="booking-feature-layout">
        <section className="feature-panel booking-panel">
          {step === 0 && <>
            <div className="eyebrow">Step 1 · Availability</div>
            <h1>Choose your rental dates.</h1>
            <div className="form-grid">
              <label>Pickup date<input type="date" min={dateOnly()} value={startDate} onChange={(event) => setStartDate(event.target.value)}/></label>
              <label>Return date<input type="date" min={startDate} value={returnDate} onChange={(event) => setReturnDate(event.target.value)}/></label>
            </div>
            <div className={`availability-result ${dateAvailable ? 'is-available' : 'is-unavailable'}`}>
              {dateAvailable ? 'Available for this date range' : 'Unavailable for this date range'}
              {item.unavailableDates?.length > 0 && <small>Owner unavailable dates: {item.unavailableDates.join(', ')}</small>}
            </div>
            {!dateAvailable && <p className="form-error">Choose dates within the owner's availability and without an overlapping reservation.</p>}
            <button className="button lime" disabled={!dateAvailable} onClick={() => { setError(''); setStep(1) }}>Continue <ChevronDown size={16}/></button>
          </>}

          {isLaptop && step === 1 && <>
            <div className="eyebrow">Step 2 · Laptop safeguard</div>
            <div className="protocol-heading"><Laptop/><h1>Laptop Rental Privacy Protocol</h1></div>
            <p>For your protection and the equipment owner's privacy, all laptop rentals must be used through a designated guest profile. Personal accounts and unauthorized software installations are not permitted.</p>
            <div className="protocol-checklist">
              {laptopPolicy.map((statement, index) => <label key={statement}><input type="checkbox" checked={privacyChecks.includes(index)} onChange={(event) => setPrivacyChecks((previous) => event.target.checked ? [...previous, index] : previous.filter((value) => value !== index))}/>{statement}</label>)}
            </div>
            <DemoWarning>This acknowledgment demonstrates policy only. The site cannot enforce operating-system restrictions or detect account logins.</DemoWarning>
            <div className="feature-actions"><button className="button button-outline" onClick={() => setStep(0)}>Back</button><button className="button lime" disabled={!allPrivacyChecked} onClick={() => { setError(''); setStep(2) }}>Acknowledge and continue</button></div>
          </>}

          {step === paymentStep && <>
            <div className="eyebrow">Step {isLaptop ? '3' : '2'} · Payment selection</div>
            <h1>Choose a payment method.</h1>
            <div className="payment-methods">
              {['GCash', 'Maya', 'Cash'].map((method) => <label className={paymentMethod === method ? 'selected' : ''} key={method}><input type="radio" name="payment" value={method} checked={paymentMethod === method} onChange={() => { setPaymentMethod(method); setPaymentConfirmed(false) }}/><span className={`payment-logo payment-${method.toLowerCase()}`}>{method === 'Cash' ? '₱' : method === 'GCash' ? 'G' : 'M'}</span><span><b>{method === 'Cash' ? 'Cash at Campus Booth' : method}</b><small>{method === 'Cash' ? 'Pay the booth team before pickup' : 'Simulated e-wallet instructions'}</small></span></label>)}
            </div>
            <div className="payment-summary">
              <div><span>Equipment rental fee</span><b>{formatMoney(rentalFee)}</b></div>
              <div><span>Rental days</span><b>{days}</b></div>
              <div><span>Security deposit · refundable</span><b>{formatMoney(deposit)}</b></div>
              <div className="summary-total"><span>Total amount due</span><b>{formatMoney(rentalFee + deposit)}</b></div>
            </div>
            {paymentMethod === 'Cash' ? (
              <div className="payment-instructions"><b>CASH PAYMENT PENDING</b><p>Bring the total to the CTRL + RENT Campus Booth. Staff will record receipt before pickup. No money is transferred by this demo.</p></div>
            ) : (
              <div className="payment-instructions"><b>Simulated {paymentMethod} instructions</b><p>Use this fictional reference at the demo booth. This prototype does not connect to {paymentMethod} or move funds.</p><code>{paymentReference}</code>{paymentConfirmed ? <div className="verified"><Check/> Payment submitted · awaiting booth verification</div> : <button className="button dark" onClick={() => setPaymentConfirmed(true)}>Confirm simulated {paymentMethod} payment</button>}</div>
            )}
            {error && <p className="form-error" role="alert">{error}</p>}
            <div className="feature-actions"><button className="button button-outline" onClick={() => setStep(isLaptop ? 1 : 0)}>Back</button><button className="button lime" onClick={() => { setError(''); setStep(reviewStep) }}>Review reservation</button></div>
          </>}

          {step === reviewStep && <>
            <div className="eyebrow">Final step · Rental agreement</div>
            <h1>Review and submit.</h1>
            <div className="feature-summary-grid">
              <span>Equipment</span><b>{item.name} · {item.equipmentCode}</b>
              <span>Dates</span><b>{startDate} — {returnDate} ({days} day{days === 1 ? '' : 's'})</b>
              <span>Payment method</span><b>{paymentMethod === 'Cash' ? 'Cash at Campus Booth' : paymentMethod}</b>
              <span>Rental fee + deposit</span><b>{formatMoney(rentalFee)} + {formatMoney(deposit)} = {formatMoney(rentalFee + deposit)}</b>
              {isLaptop && <><span>Privacy status</span><b>LAPTOP PRIVACY PROTOCOL ACKNOWLEDGED</b></>}
            </div>
            <label className="agreement-check"><input type="checkbox" checked={agreementAcknowledged} onChange={(event) => setAgreementAcknowledged(event.target.checked)}/><span>{rentalAgreement}<small>Referral is subject to university policy and proper procedures; CTRL + RENT cannot impose disciplinary sanctions.</small></span></label>
            {error && <p className="form-error" role="alert">{error}</p>}
            <div className="feature-actions"><button className="button button-outline" onClick={() => setStep(paymentStep)}>Back to payment</button><button className="button lime" disabled={!agreementAcknowledged || (paymentMethod !== 'Cash' && !paymentConfirmed)} onClick={submitReservation}>Submit reservation <Check size={16}/></button></div>
          </>}
        </section>
        <aside className="feature-panel booking-item-summary">
          <img src={item.image} alt={item.name}/>
          <div className="eyebrow">{item.category} · {item.equipmentCode}</div>
          <h2>{item.name}</h2>
          <div className="summary-line"><span>Daily rate</span><b>{formatMoney(item.pricePerDay)}</b></div>
          <div className="summary-line"><span>Source</span><b>{item.source === 'organization' ? 'CTRL + RENT Backup Equipment' : 'Student-Owned Equipment'}</b></div>
          <QRCodeSVG value={item.qrCode} size={112} title={`Equipment QR ${item.equipmentCode}`}/>
          <small>Fictional equipment QR · no personal information</small>
        </aside>
      </div>
    </main>
  )
}

export function ListingPage() {
  const navigate = useNavigate()
  const { state, setState } = useDemo()
  const user = state.users.find((candidate) => candidate.id === state.currentUserId)
  const [form, setForm] = useState({
    name: '', category: 'Cameras', brand: '', description: '', price: '', condition: 'Excellent',
    availableFrom: dateOnly(), availableTo: dateOnly(new Date(Date.now() + 365 * 86400000)), unavailableDates: '', pickup: 'CTRL + RENT Campus Booth',
  })
  const [error, setError] = useState('')

  const submit = (event) => {
    event.preventDefault()
    setError('')
    if (!user?.verified) {
      setError('Verify a permitted institutional email before listing equipment.')
      return
    }
    if (form.availableTo && form.availableTo < form.availableFrom) {
      setError('The availability end date must be on or after the start date.')
      return
    }
    const codePrefix = { Cameras: 'CAM', Laptops: 'LAP', Audio: 'AUD', Lighting: 'LGT', Accessories: 'ACC' }[form.category]
    const id = makeReference('GEAR')
    const equipmentCode = makeReference(`CR-${codePrefix}`)
    const equipmentItem = {
      id,
      name: form.name.trim(),
      category: form.category,
      brand: form.brand.trim(),
      pricePerDay: Number(form.price),
      description: form.description.trim(),
      specifications: { Condition: form.condition },
      condition: form.condition,
      availability: true,
      currentStatus: 'Available',
      owner: { name: user.name },
      ownerId: user.id,
      equipmentCode,
      image: state.equipment.find((item) => item.category === form.category)?.image || '',
      rating: 5,
      featured: false,
      source: 'student',
      deposit: SECURITY_DEPOSIT,
      availableFrom: form.availableFrom,
      availableTo: form.availableTo,
      unavailableDates: form.unavailableDates.split(',').map((date) => date.trim()).filter(Boolean),
      preferredPickup: form.pickup,
      qrCode: equipmentCode,
      custodyHistory: [],
    }
    setState((previous) => ({
      ...previous,
      equipment: [equipmentItem, ...previous.equipment],
      activity: [activityEntry('Equipment listed', id, `${equipmentItem.name} was added to the student-owned catalog.`), ...previous.activity],
    }))
    navigate('/dashboard')
  }

  return (
    <main className="feature-page">
      <PageIntro label="Lender tools · Keep possession of your gear" title="List equipment on your schedule." description="You keep your equipment until a reservation is confirmed. The booth coordinates the rental handoff."/>
      <form className="feature-panel feature-form listing-feature-form" onSubmit={submit}>
        <div className="form-grid">
          <label>Equipment name<input required value={form.name} onChange={(event) => setForm({ ...form, name: event.target.value })}/></label>
          <label>Category<select value={form.category} onChange={(event) => setForm({ ...form, category: event.target.value })}>{['Cameras', 'Laptops', 'Audio', 'Lighting', 'Accessories'].map((category) => <option key={category}>{category}</option>)}</select></label>
          <label>Brand<input required value={form.brand} onChange={(event) => setForm({ ...form, brand: event.target.value })}/></label>
          <label>Rental price per day<input required type="number" min="1" value={form.price} onChange={(event) => setForm({ ...form, price: event.target.value })}/></label>
          <label>Available from<input required type="date" min={dateOnly()} value={form.availableFrom} onChange={(event) => setForm({ ...form, availableFrom: event.target.value })}/></label>
          <label>Available through<input type="date" min={form.availableFrom} value={form.availableTo} onChange={(event) => setForm({ ...form, availableTo: event.target.value })}/></label>
          <label>Unavailable dates <small>Comma-separated YYYY-MM-DD values</small><input value={form.unavailableDates} onChange={(event) => setForm({ ...form, unavailableDates: event.target.value })} placeholder="2026-12-10, 2026-12-11"/></label>
          <label>Preferred pickup arrangement<select value={form.pickup} onChange={(event) => setForm({ ...form, pickup: event.target.value })}><option>CTRL + RENT Campus Booth</option><option>Coordinate at the campus booth</option></select></label>
        </div>
        <label>Equipment description<textarea required rows="4" value={form.description} onChange={(event) => setForm({ ...form, description: event.target.value })}/></label>
        <label>Condition<select value={form.condition} onChange={(event) => setForm({ ...form, condition: event.target.value })}><option>Excellent</option><option>Good</option><option>Fair</option></select></label>
        {error && <p className="form-error" role="alert">{error}</p>}
        <DemoWarning>Listings are stored only in this browser. You keep possession of your gear until an approved reservation is ready for booth handover.</DemoWarning>
        <button className="button lime" type="submit">Add student-owned listing</button>
      </form>
    </main>
  )
}

function ReservationCard({ reservation, user, state, setState }) {
  const item = reservationItem(state, reservation)
  const isOwner = reservation.ownerId === user.id
  const isRenter = reservation.renterId === user.id
  const [backupNotice, setBackupNotice] = useState('')

  const changeReservation = (status) => {
    const ownerAction = isOwner && (
      (['Approved', 'Rejected'].includes(status) && reservation.reservationStatus === 'Reservation Pending') ||
      (status === 'Lender Unavailable' && ['Approved', 'Reserved'].includes(reservation.reservationStatus))
    )
    const renterDecline = isRenter && status === 'Cancelled' && reservation.reservationStatus === 'Backup Proposed'
    if (!ownerAction && !renterDecline) return
    setState((previous) => {
      const activeOtherReservation = previous.reservations.some((entry) =>
        entry.id !== reservation.id &&
        entry.equipmentId === reservation.equipmentId &&
        !['Rejected', 'Cancelled', 'Completed'].includes(entry.reservationStatus)
      )
      const itemStatus = status === 'Rejected' || status === 'Cancelled'
        ? activeOtherReservation ? 'Reservation Pending' : 'Available'
        : status === 'Approved' ? 'Reserved' : 'Temporarily Unavailable'
      return {
        ...previous,
        reservations: previous.reservations.map((entry) => entry.id === reservation.id
          ? { ...entry, reservationStatus: status, updatedAt: new Date().toISOString() }
          : entry),
        equipment: previous.equipment.map((entry) => entry.id === reservation.equipmentId
          ? { ...entry, currentStatus: itemStatus }
          : entry),
        notifications: [notificationEntry(isRenter ? reservation.ownerId : reservation.renterId, `Reservation ${reservation.id} is now ${status}.`), ...previous.notifications],
        activity: [activityEntry(`Reservation ${status.toLowerCase()}`, reservation.id, `${user.name} updated the reservation status.`), ...previous.activity],
      }
    })
  }

  const respondToBackup = (accept) => {
    if (!isRenter || reservation.reservationStatus !== 'Backup Proposed') return
    const replacement = state.equipment.find((entry) => entry.id === reservation.backupEquipmentId)
    if (!replacement) return
    if (accept) {
      if (!isAvailableForDates(state, replacement, reservation.startDate, reservation.returnDate, reservation.id)) {
        setBackupNotice('That backup item is no longer available for these dates. Ask booth staff to propose another option.')
        return
      }
      const rentalDaysCount = rentalDays(reservation.startDate, reservation.returnDate)
      const rentalFee = replacement.pricePerDay * rentalDaysCount
      const priceChanged = rentalFee !== reservation.rentalFee
      const commissionPercent = reservation.commissionPercent ?? state.settings?.commissionPercent ?? 10
      const payoutBreakdown = commissionBreakdown(rentalFee, commissionPercent)
      const paymentStatus = priceChanged
        ? reservation.paymentMethod === 'Cash' ? 'Unpaid' : 'Awaiting Booth Verification'
        : reservation.paymentStatus
      setState((previous) => ({
        ...previous,
        reservations: previous.reservations.map((entry) => entry.id === reservation.id ? {
          ...entry,
          equipmentId: replacement.id,
          equipmentName: replacement.name,
          equipmentCode: replacement.equipmentCode,
          ownerId: replacement.ownerId,
          rentalDays: rentalDaysCount,
          rentalFee,
          totalCost: rentalFee + reservation.deposit,
          commissionPercent,
          ...payoutBreakdown,
          paymentStatus,
          rentalFeeStatus: priceChanged ? 'Awaiting Collection' : entry.rentalFeeStatus,
          depositStatus: priceChanged ? 'Awaiting Collection' : entry.depositStatus,
          reservationStatus: 'Approved',
          backupEquipmentId: null,
          backupAccepted: true,
        } : entry),
        transactions: previous.transactions.map((entry) => entry.reservationId === reservation.id ? {
          ...entry,
          amount: rentalFee + reservation.deposit,
          rentalFee,
          ...payoutBreakdown,
          status: paymentStatus,
          rentalFeeStatus: priceChanged ? 'Awaiting Collection' : entry.rentalFeeStatus,
          depositStatus: priceChanged ? 'Awaiting Collection' : entry.depositStatus,
          verifiedAt: priceChanged ? null : entry.verifiedAt,
        } : entry),
        equipment: previous.equipment.map((entry) => entry.id === replacement.id ? { ...entry, currentStatus: 'Reserved' } : entry),
        notifications: [notificationEntry('booth-team', `${user.name} accepted backup equipment for ${reservation.id}. Revised total: ${formatMoney(rentalFee + reservation.deposit)}${priceChanged ? '; payment requires booth verification.' : '.'}`), ...previous.notifications],
        activity: [activityEntry('Backup equipment accepted', reservation.id, `${user.name} accepted ${replacement.name} as a replacement. Revised total: ${formatMoney(rentalFee + reservation.deposit)}.`), ...previous.activity],
      }))
    } else {
      changeReservation('Cancelled')
    }
  }

  const proposal = state.equipment.find((entry) => entry.id === reservation.backupEquipmentId)
  const proposalRentalFee = proposal && rentalDays(reservation.startDate, reservation.returnDate) * proposal.pricePerDay
  const proposalTotal = proposalRentalFee === undefined ? null : proposalRentalFee + reservation.deposit
  const stages = [
    { label: 'Request', done: true },
    { label: 'Owner approved', done: ['Approved', 'Reserved', 'Currently Rented', 'Returned', 'Completed'].includes(reservation.reservationStatus) },
    { label: 'Payment verified', done: reservation.paymentStatus === 'Held by CTRL + RENT' || Boolean(reservation.pickupTimestamp) },
    { label: 'Pickup scan', done: Boolean(reservation.pickupTimestamp) },
    { label: 'Return inspection', done: Boolean(reservation.returnTimestamp) },
    { label: 'Deposit review', done: ['Refund Pending', 'Refunded'].includes(reservation.depositStatus) },
    { label: 'Owner payout', done: reservation.rentalFeeStatus === 'Released to Equipment Owner' },
  ]

  return (
    <article className="reservation-card">
      <header><div><span className="eyebrow">{reservation.id}</span><h3>{reservation.equipmentName || item?.name}</h3></div><StatusPill value={reservation.reservationStatus}/></header>
      <div className="reservation-card-grid">
        <span>Dates</span><b>{reservation.startDate} — {reservation.returnDate}</b>
        <span>Owner / renter</span><b>{state.users.find((entry) => entry.id === (isOwner ? reservation.renterId : reservation.ownerId))?.name || 'Demo account'}</b>
        <span>Payment</span><b>{reservation.paymentMethod} · {reservation.paymentStatus}</b>
        <span>Total</span><b>{formatMoney(reservation.totalCost)}</b>
        {reservation.privacyAcknowledged && <><span>Laptop privacy</span><b>LAPTOP PRIVACY PROTOCOL ACKNOWLEDGED</b></>}
        {reservation.agreementAcknowledged && <><span>Rental agreement</span><b>Acknowledged · demo</b></>}
      </div>
      <div className="reservation-stage-track" aria-label="Rental process progress">{stages.map((stage) => <span className={stage.done ? 'reached' : ''} key={stage.label}>{stage.label}</span>)}</div>
      {proposal && isRenter && reservation.reservationStatus === 'Backup Proposed' && (
        <div className="backup-proposal">
          <b>Backup alternative proposed: {proposal.name}</b>
          <p>The original lender cannot fulfill this request. Original rental: {formatMoney(reservation.rentalFee)}. Backup rental: {formatMoney(proposalRentalFee)}. Revised total including deposit: {formatMoney(proposalTotal)}. Accept the replacement or decline and cancel. No substitution occurs automatically.</p>
          {proposalRentalFee !== reservation.rentalFee && <p role="status">The price changed; accepting will require booth payment verification before pickup.</p>}
          <div className="feature-actions"><button className="button button-outline" onClick={() => respondToBackup(false)}>Decline replacement</button><button className="button lime" onClick={() => respondToBackup(true)}>Accept backup equipment</button></div>
        </div>
      )}
      {isOwner && reservation.reservationStatus === 'Reservation Pending' && (
        <div className="feature-actions"><button className="button button-outline" onClick={() => changeReservation('Rejected')}>Reject request</button><button className="button lime" onClick={() => changeReservation('Approved')}>Approve reservation</button></div>
      )}
      {isOwner && ['Approved', 'Reserved'].includes(reservation.reservationStatus) && <button className="button button-outline" onClick={() => changeReservation('Lender Unavailable')}>I cannot fulfill this booking</button>}
      {reservation.reservationStatus === 'Lender Unavailable' && isRenter && <p className="status-note">The lender is unavailable. Booth staff may propose a compatible backup item.</p>}
      {backupNotice && <p className="status-note">{backupNotice}</p>}
    </article>
  )
}

export function StudentDashboard() {
  const { state, setState } = useDemo()
  const user = state.users.find((candidate) => candidate.id === state.currentUserId) || state.users[0]
  const [tab, setTab] = useState('Overview')
  const reservations = reservationsForUser(state, user.id)
  const ownedItems = state.equipment.filter((item) => item.ownerId === user.id)
  const userReservationIds = new Set(reservations.map((reservation) => reservation.id))
  const transactions = state.transactions.filter((transaction) => userReservationIds.has(transaction.reservationId))
  const userNotifications = state.notifications.filter((notification) => notification.userId === user.id).slice(0, 5)

  return (
    <main className="student-dashboard">
      <aside className="feature-sidebar">
        <div className="dash-profile"><div className="avatar">{user.name.split(' ').map((part) => part[0]).join('').slice(0, 2)}</div><div><b>{user.name}</b><span>{user.verified ? 'VERIFIED STUDENT' : 'Unverified demo account'}</span></div></div>
        {user.verified && <span className="verified-indicator"><ShieldCheck size={15}/> VERIFIED STUDENT</span>}
        <label className="demo-account-switcher">Switch demo account<select value={user.id} onChange={(event) => setState((previous) => ({ ...previous, currentUserId: event.target.value }))}>{state.users.filter((candidate) => candidate.role !== 'staff').map((candidate) => <option key={candidate.id} value={candidate.id}>{candidate.name}</option>)}</select></label>
        <nav>{['Overview', 'My Reservations', 'My Equipment', 'Transactions', 'Activity'].map((name) => <button className={tab === name ? 'active' : ''} key={name} onClick={() => setTab(name)}>{name}</button>)}</nav>
        <Link className="button lime" to="/list-equipment">List equipment</Link>
      </aside>
      <section className="feature-dashboard-content">
        {tab === 'Overview' && <>
          <div className="dashboard-title"><div><div className="eyebrow">Student account · demo</div><h1>Good to see you, {user.name.split(' ')[0]}.</h1></div><Link to="/browse">Browse gear →</Link></div>
          <div className="dashboard-stats"><article><span>Reservations</span><b>{reservations.length}</b></article><article><span>My equipment</span><b>{ownedItems.length}</b></article><article><span>Pending requests</span><b>{reservations.filter((entry) => entry.reservationStatus === 'Reservation Pending').length}</b></article><article><span>Transactions</span><b>{transactions.length}</b></article></div>
          <section className="dashboard-block"><header><h2>Notifications</h2><span>SIMULATED</span></header>{userNotifications.length ? userNotifications.map((notification) => <p className="notification-row" key={notification.id}>{notification.message}<small>{new Date(notification.timestamp).toLocaleString()}</small></p>) : <p>No new notifications.</p>}</section>
          <section className="dashboard-block"><header><h2>Recent reservations</h2><button className="text-link" onClick={() => setTab('My Reservations')}>View all</button></header>{reservations.slice(0, 3).map((reservation) => <ReservationCard key={reservation.id} reservation={reservation} user={user} state={state} setState={setState}/>)}</section>
          {!user.verified && <DemoWarning>Register with an approved university domain to unlock the verified-student demo workflow.</DemoWarning>}
        </>}
        {tab === 'My Reservations' && <>
          <div className="dashboard-title"><div><div className="eyebrow">Rental timeline</div><h1>My reservations</h1></div></div>
          <div className="reservation-timeline">
            {['Reservation Pending', 'Approved', 'Awaiting Booth Handover', 'Currently Rented', 'Returned', 'Completed'].map((stage) => <span className={reservations.some((reservation) => reservation.reservationStatus === stage) ? 'reached' : ''} key={stage}>{stage}</span>)}
          </div>
          {reservations.length ? reservations.map((reservation) => <ReservationCard key={reservation.id} reservation={reservation} user={user} state={state} setState={setState}/>) : <div className="empty-state"><h3>No reservations yet</h3><Link to="/browse">Find equipment</Link></div>}
        </>}
        {tab === 'My Equipment' && <>
          <div className="dashboard-title"><div><div className="eyebrow">Lender workspace</div><h1>My equipment</h1></div><Link className="button lime" to="/list-equipment">Add equipment</Link></div>
          {ownedItems.length ? ownedItems.map((item) => <article className="equipment-owner-card" key={item.id}><div><span className="eyebrow">{item.equipmentCode}</span><h3>{item.name}</h3><StatusPill value={item.currentStatus}/></div><div><b>Availability calendar</b><span>{item.availableFrom} — {item.availableTo}</span><small>{item.unavailableDates.length ? `Unavailable: ${item.unavailableDates.join(', ')}` : 'No blocked dates'}</small></div><div><b>Next confirmed rental</b><span>{reservations.filter((entry) => entry.equipmentId === item.id && ['Approved', 'Reserved', 'Currently Rented'].includes(entry.reservationStatus)).sort((a, b) => a.startDate.localeCompare(b.startDate))[0]?.startDate || 'None'}</span><small>{reservations.filter((entry) => entry.equipmentId === item.id && entry.reservationStatus === 'Reservation Pending').length} pending reservations</small></div><QRCodeSVG value={item.qrCode} size={76} title={`Equipment QR ${item.equipmentCode}`}/></article>) : <div className="empty-state"><h3>No student-owned equipment</h3><p>List your gear and keep it until a reservation is confirmed.</p><Link to="/list-equipment">Create a listing</Link></div>}
        </>}
        {tab === 'Transactions' && <>
          <div className="dashboard-title"><div><div className="eyebrow">Simulated money movement</div><h1>Transactions</h1></div></div>
          <div className="table-scroll"><table><thead><tr><th>Transaction</th><th>Reservation</th><th>Method</th><th>Amount</th><th>Payment status</th><th>Deposit</th></tr></thead><tbody>{transactions.map((transaction) => <tr key={transaction.id}><td>{transaction.id}<small>{transaction.reference}</small></td><td>{transaction.reservationId}</td><td>{transaction.method}</td><td>{formatMoney(transaction.amount)}</td><td><StatusPill value={transaction.status}/></td><td>{transaction.depositStatus || (['Held by CTRL + RENT', 'Refund Pending', 'Refunded'].includes(transaction.status) ? 'Held' : 'Awaiting Collection')}</td></tr>)}</tbody></table></div>
          {!transactions.length && <div className="empty-state"><h3>No transactions recorded</h3><p>Simulated payment records will appear here after you submit a reservation.</p></div>}
          <DemoWarning>GCash, Maya, cash collection, held funds and refunds are simulations only. No real money is transferred or held.</DemoWarning>
        </>}
        {tab === 'Activity' && <>
          <div className="dashboard-title"><div><div className="eyebrow">Local activity log</div><h1>Activity</h1></div></div>
          {state.activity.slice(0, 20).map((entry) => <div className="activity-log-row" key={entry.id}><span>{new Date(entry.timestamp).toLocaleString()}</span><b>{entry.action}</b><span>{entry.description}</span></div>)}
        </>}
      </section>
    </main>
  )
}

export { laptopPolicy, rentalAgreement }
