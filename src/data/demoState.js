import { equipment as seedEquipment } from './equipment.js'
import { DEFAULT_COMMISSION_PERCENT } from './adminConfig.js'

export const STORAGE_KEY = 'ctrl-rent-demo-v1'
export const EMAIL_DOMAINS = ['student.example.edu.ph', 'example.edu.ph']
export const SECURITY_DEPOSIT = 1000
export const OWNERSHIP_TYPES = {
  PEER: 'peer',
  STAFF: 'staff',
  COMPANY: 'company',
}

export const OWNERSHIP_LABELS = {
  [OWNERSHIP_TYPES.PEER]: 'Peer-Owned Equipment',
  [OWNERSHIP_TYPES.STAFF]: 'Staff-Owned Equipment',
  [OWNERSHIP_TYPES.COMPANY]: 'CTRL + RENT-Owned Equipment',
}

export function normalizeOwnershipType(value, source) {
  if (Object.values(OWNERSHIP_TYPES).includes(value)) return value
  if (value === OWNERSHIP_LABELS[OWNERSHIP_TYPES.STAFF]) return OWNERSHIP_TYPES.STAFF
  if (value === OWNERSHIP_LABELS[OWNERSHIP_TYPES.COMPANY]) return OWNERSHIP_TYPES.COMPANY
  if (source === 'organization') return OWNERSHIP_TYPES.COMPANY
  if (source === 'staff') return OWNERSHIP_TYPES.STAFF
  return OWNERSHIP_TYPES.PEER
}

export function ownershipTypeLabel(value) {
  return OWNERSHIP_LABELS[normalizeOwnershipType(value)]
}

export function commissionBreakdown(rentalFee, commissionPercent = DEFAULT_COMMISSION_PERCENT, ownershipType = OWNERSHIP_TYPES.PEER) {
  const type = normalizeOwnershipType(ownershipType)
  const commissionApplicable = type === OWNERSHIP_TYPES.PEER
  const appliedCommissionPercent = commissionApplicable ? commissionPercent : 0
  const commissionAmount = Math.round(rentalFee * appliedCommissionPercent) / 100
  const platformCommission = commissionAmount
  const ownerEarnings = type === OWNERSHIP_TYPES.COMPANY
    ? 0
    : rentalFee - commissionAmount
  return {
    commissionPercent: appliedCommissionPercent,
    commissionAmount,
    platformCommission,
    commissionApplicable,
    ownerEarnings,
    staffOwnerEarnings: type === OWNERSHIP_TYPES.STAFF ? rentalFee : 0,
    companyOwnedRevenue: type === OWNERSHIP_TYPES.COMPANY ? rentalFee : 0,
  }
}

export function rentalFinancialSummary(reservations, transactions, expenses = []) {
  const transactionByReservation = new Map()
  for (const transaction of transactions) {
    if (!transactionByReservation.has(transaction.reservationId)) {
      transactionByReservation.set(transaction.reservationId, transaction)
    }
  }
  const totals = {
    totalRentalVolume: 0,
    platformCommissionRevenue: 0,
    staffEquipmentEarnings: 0,
    companyOwnedEquipmentRevenue: 0,
    peerOwnerPayouts: 0,
    peerPayoutsPending: 0,
    peerPayoutsPaid: 0,
    staffPayouts: 0,
    staffPayoutsPending: 0,
    staffPayoutsPaid: 0,
    completedRentals: 0,
    operatingExpenses: expenses.reduce((sum, expense) => sum + Number(expense.amount || 0), 0),
  }
  const collectedStatuses = ['Held by CTRL + RENT', 'Refund Pending', 'Refunded']

  for (const reservation of reservations) {
    if (reservation.reservationStatus !== 'Completed') continue
    const transaction = transactionByReservation.get(reservation.id)
    if (!transaction || !collectedStatuses.includes(transaction.paymentStatus || transaction.status)) continue
    const ownershipType = normalizeOwnershipType(transaction.ownershipType ?? reservation.ownershipType)
    const rentalFee = Number(transaction.rentalFee ?? reservation.rentalFee ?? 0)
    const commissionPercent = transaction.commissionPercent ?? reservation.commissionPercent ?? DEFAULT_COMMISSION_PERCENT
    const breakdown = commissionBreakdown(rentalFee, commissionPercent, ownershipType)
    const commission = Number(transaction.commissionAmount ?? transaction.platformCommission ?? reservation.commissionAmount ?? reservation.platformCommission ?? breakdown.commissionAmount)
    const ownerEarnings = Number(transaction.ownerEarnings ?? reservation.ownerEarnings ?? breakdown.ownerEarnings)
    const staffEarnings = Number(transaction.staffOwnerEarnings ?? reservation.staffOwnerEarnings ?? breakdown.staffOwnerEarnings)
    const companyRevenue = Number(transaction.companyOwnedRevenue ?? reservation.companyOwnedRevenue ?? breakdown.companyOwnedRevenue)
    const payoutStatus = transaction.payoutStatus ?? reservation.payoutStatus ??
      (reservation.rentalFeeStatus === 'Released to Equipment Owner' ? 'Paid' : ownershipType === OWNERSHIP_TYPES.COMPANY ? 'Not Applicable' : 'Pending')

    totals.totalRentalVolume += rentalFee
    totals.completedRentals += 1
    if (ownershipType === OWNERSHIP_TYPES.PEER) {
      totals.platformCommissionRevenue += commission
      totals.peerOwnerPayouts += ownerEarnings
      if (payoutStatus === 'Paid') totals.peerPayoutsPaid += ownerEarnings
      else totals.peerPayoutsPending += ownerEarnings
    } else if (ownershipType === OWNERSHIP_TYPES.STAFF) {
      totals.staffEquipmentEarnings += staffEarnings
      totals.staffPayouts += staffEarnings
      if (payoutStatus === 'Paid') totals.staffPayoutsPaid += staffEarnings
      else totals.staffPayoutsPending += staffEarnings
    } else {
      totals.companyOwnedEquipmentRevenue += companyRevenue
    }
  }

  totals.companyRevenue = totals.platformCommissionRevenue + totals.companyOwnedEquipmentRevenue
  totals.netCompanyProfit = totals.companyRevenue - totals.operatingExpenses
  return totals
}

export function heldDepositTotal(reservations, transactions) {
  const collectedReservationIds = new Set(
    transactions
      .filter((transaction) => ['Held by CTRL + RENT', 'Refund Pending', 'Refunded'].includes(transaction.status))
      .map((transaction) => transaction.reservationId)
  )
  return reservations
    .filter((reservation) =>
      collectedReservationIds.has(reservation.id) &&
      ['Held', 'Refund Pending', 'Requires Review', 'Eligible for Refund'].includes(reservation.depositStatus)
    )
    .reduce((total, reservation) => total + Number(reservation.deposit || 0), 0)
}

const today = () => {
  const date = new Date()
  date.setMinutes(date.getMinutes() - date.getTimezoneOffset())
  return date.toISOString().slice(0, 10)
}

const offsetDate = (offset) => {
  const date = new Date(`${today()}T12:00:00`)
  date.setDate(date.getDate() + offset)
  return date.toISOString().slice(0, 10)
}

const slug = (value) => value.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')

const backupInventory = [
  {
    id: 'backup-company-camera-demo',
    name: 'CTRL + RENT Demo Camera Kit',
    category: 'Cameras',
    brand: 'CTRL + RENT',
    pricePerDay: 500,
    description: 'CTRL + RENT-owned demo listing used to demonstrate company rental revenue.',
    specifications: { Included: 'Camera body, kit lens, battery' },
    condition: 'Excellent',
    owner: { name: 'CTRL + RENT' },
    equipmentCode: 'CR-CAM-500',
    image: seedEquipment[0].image,
    rating: 5,
    featured: false,
  },
  {
    id: 'backup-canon-250d',
    name: 'Canon EOS 250D',
    category: 'Cameras',
    brand: 'Canon',
    pricePerDay: 450,
    description: 'CTRL + RENT-owned backup camera for confirmed campus reservations.',
    specifications: { Sensor: '24.1 MP APS-C', Included: 'Kit lens, battery, 32GB card' },
    condition: 'Excellent',
    owner: { name: 'CTRL + RENT' },
    equipmentCode: 'CR-CAM-001',
    image: seedEquipment[0].image,
    rating: 5,
    featured: false,
  },
  {
    id: 'backup-boya-m1',
    name: 'BOYA BY-M1 Microphone',
    category: 'Audio',
    brand: 'BOYA',
    pricePerDay: 80,
    description: 'CTRL + RENT-owned backup microphone for campus reservations.',
    specifications: { Type: 'Lavalier', Connection: '3.5mm TRRS' },
    condition: 'Good',
    owner: { name: 'CTRL + RENT' },
    equipmentCode: 'CR-AUD-003',
    image: seedEquipment.find((item) => item.id === 'boya-m1').image,
    rating: 5,
    featured: false,
  },
  {
    id: 'backup-manfrotto-tripod',
    name: 'Manfrotto Tripod',
    category: 'Accessories',
    brand: 'Manfrotto',
    pricePerDay: 120,
    description: 'CTRL + RENT-owned backup tripod for campus reservations.',
    specifications: { Height: 'Up to 1.65m', Load: '5kg' },
    condition: 'Good',
    owner: { name: 'CTRL + RENT' },
    equipmentCode: 'CR-ACC-005',
    image: seedEquipment.find((item) => item.id === 'manfrotto-tripod').image,
    rating: 5,
    featured: false,
  },
  {
    id: 'backup-asus-vivobook',
    name: 'ASUS Vivobook Laptop',
    category: 'Laptops',
    brand: 'ASUS',
    pricePerDay: 400,
    description: 'CTRL + RENT-owned backup laptop for campus reservations.',
    specifications: { CPU: 'Intel i5', RAM: '8GB', Storage: '512GB SSD' },
    condition: 'Good',
    owner: { name: 'CTRL + RENT' },
    equipmentCode: 'CR-LAP-002',
    image: seedEquipment.find((item) => item.id === 'asus-tuf').image,
    rating: 5,
    featured: false,
  },
]

const staffInventory = [
  {
    id: 'staff-demo-camera',
    name: 'Staff-Owned Demo Camera',
    category: 'Cameras',
    brand: 'Canon',
    pricePerDay: 500,
    description: 'Personal camera listed by the CTRL + RENT staff demo account.',
    specifications: { Sensor: '24.1 MP APS-C', Included: 'Camera body, battery' },
    condition: 'Excellent',
    owner: { name: 'Alex Rivera' },
    equipmentCode: 'STAFF-CAM-001',
    image: seedEquipment[0].image,
    rating: 5,
    featured: false,
  },
]

export function createDemoState() {
  const owners = [...new Set(seedEquipment.map((item) => item.owner.name))]
  const users = [
    {
      id: 'demo-student',
      name: 'Juan Dela Cruz',
      email: 'juan@student.example.edu.ph',
      verified: true,
      role: 'student',
    },
    ...owners.map((name) => ({
      id: `owner-${slug(name)}`,
      name,
      email: `${slug(name)}@student.example.edu.ph`,
      verified: true,
      role: 'lender',
    })),
    {
      id: 'staff-demo',
      name: 'Alex Rivera',
      email: 'alex.rivera@staff.example.edu.ph',
      verified: true,
      role: 'staff',
    },
    {
      id: 'ctrl-rent',
      name: 'CTRL + RENT',
      email: 'company@example.edu.ph',
      verified: true,
      role: 'company',
    },
    {
      id: 'booth-team',
      name: 'CTRL + RENT Booth Team',
      email: 'booth@example.edu.ph',
      verified: true,
      role: 'staff',
    },
  ]

  const equipment = [...seedEquipment, ...backupInventory, ...staffInventory].map((item) => {
    const ownershipType = item.id.startsWith('backup-')
      ? OWNERSHIP_TYPES.COMPANY
      : item.id.startsWith('staff-') ? OWNERSHIP_TYPES.STAFF : OWNERSHIP_TYPES.PEER
    const ownerId = ownershipType === OWNERSHIP_TYPES.COMPANY
      ? 'ctrl-rent'
      : ownershipType === OWNERSHIP_TYPES.STAFF ? 'staff-demo' : `owner-${slug(item.owner.name)}`
    const source = ownershipType === OWNERSHIP_TYPES.COMPANY ? 'organization' : ownershipType === OWNERSHIP_TYPES.STAFF ? 'staff' : 'student'
    return {
      ...item,
      ownerId,
      ownerName: item.owner.name,
      ownershipType,
      source,
      availability: item.availability !== false,
      currentStatus: item.availability === false ? 'Temporarily Unavailable' : 'Available',
      deposit: SECURITY_DEPOSIT,
      availableFrom: today(),
      availableTo: offsetDate(365),
      unavailableDates: [],
      preferredPickup: 'CTRL + RENT Campus Booth',
      qrCode: item.equipmentCode,
      custodyHistory: [],
    }
  })

  const reservationId = 'CTR-7K2M9P'
  const equipmentItem = equipment.find((item) => item.id === 'canon-250d')
  const ownerId = equipmentItem.ownerId
  const reservation = {
    id: reservationId,
    equipmentId: equipmentItem.id,
    equipmentName: equipmentItem.name,
    equipmentCode: equipmentItem.equipmentCode,
    renterId: 'demo-student',
    ownerId,
    ownerName: equipmentItem.owner.name,
    ownershipType: equipmentItem.ownershipType,
    startDate: offsetDate(7),
    returnDate: offsetDate(8),
    rentalDays: 2,
    rentalFee: equipmentItem.pricePerDay * 2,
    totalCost: equipmentItem.pricePerDay * 2 + SECURITY_DEPOSIT,
    commissionPercent: DEFAULT_COMMISSION_PERCENT,
    ...commissionBreakdown(equipmentItem.pricePerDay * 2, DEFAULT_COMMISSION_PERCENT, equipmentItem.ownershipType),
    deposit: SECURITY_DEPOSIT,
    rentalFeeStatus: 'Awaiting Collection',
    paymentMethod: 'Maya',
    paymentStatus: 'Awaiting Booth Verification',
    transactionStatus: 'Pending',
    payoutStatus: 'Pending',
    depositStatus: 'Awaiting Collection',
    reservationStatus: 'Reservation Pending',
    privacyAcknowledged: false,
    agreementAcknowledged: true,
    backupEquipmentId: null,
    createdAt: new Date().toISOString(),
    pickupTimestamp: null,
    returnTimestamp: null,
  }

  const sampleReservations = [
    { id: 'CTR-SAMPLE-PEER', equipmentId: 'asus-tuf' },
    { id: 'CTR-SAMPLE-STAFF', equipmentId: 'staff-demo-camera' },
    { id: 'CTR-SAMPLE-COMPANY', equipmentId: 'backup-company-camera-demo' },
  ].map(({ id, equipmentId }) => {
    const item = equipment.find((entry) => entry.id === equipmentId)
    const fee = 500
    const breakdown = commissionBreakdown(fee, DEFAULT_COMMISSION_PERCENT, item.ownershipType)
    const completedAt = new Date(`${offsetDate(-29)}T12:00:00`).toISOString()
    return {
    id,
    equipmentId,
    equipmentName: item.name,
    equipmentCode: item.equipmentCode,
    renterId: 'demo-student',
    ownerId: item.ownerId,
    ownerName: item.owner.name,
    ownershipType: item.ownershipType,
    startDate: offsetDate(-30),
    returnDate: offsetDate(-29),
    rentalDays: 1,
    rentalFee: fee,
    totalCost: fee + SECURITY_DEPOSIT,
    deposit: SECURITY_DEPOSIT,
    commissionPercent: breakdown.commissionPercent,
    ...breakdown,
    paymentMethod: 'Maya',
    paymentStatus: 'Held by CTRL + RENT',
    transactionStatus: 'Completed',
    payoutStatus: item.ownershipType === OWNERSHIP_TYPES.COMPANY ? 'Not Applicable' : 'Pending',
    rentalFeeStatus: item.ownershipType === OWNERSHIP_TYPES.COMPANY ? 'Not Applicable' : 'Held',
    depositStatus: 'Refunded',
    reservationStatus: 'Completed',
    createdAt: completedAt,
    pickupTimestamp: completedAt,
    returnTimestamp: completedAt,
    payoutAt: null,
    }
  })

  const sampleTransactions = sampleReservations.map((sample, index) => ({
    id: `TXN-SAMPLE-${['PEER', 'STAFF', 'COMPANY'][index]}`,
    reservationId: sample.id,
    amount: sample.totalCost,
    rentalFee: sample.rentalFee,
    deposit: sample.deposit,
    equipmentName: sample.equipmentName,
    equipmentCode: sample.equipmentCode,
    ownershipType: sample.ownershipType,
    ownerId: sample.ownerId,
    ownerName: sample.ownerName,
    commissionPercent: sample.commissionPercent,
    commissionAmount: sample.commissionAmount,
    platformCommission: sample.platformCommission,
    commissionApplicable: sample.commissionApplicable,
    ownerEarnings: sample.ownerEarnings,
    staffOwnerEarnings: sample.staffOwnerEarnings,
    companyOwnedRevenue: sample.companyOwnedRevenue,
    transactionStatus: sample.transactionStatus,
    paymentStatus: sample.paymentStatus,
    payoutStatus: sample.payoutStatus,
    method: sample.paymentMethod,
    status: 'Held by CTRL + RENT',
    rentalFeeStatus: sample.rentalFeeStatus,
    depositStatus: sample.depositStatus,
    timestamp: sample.returnTimestamp,
    reference: `MAYA-${sample.id}`,
  }))

  return {
    users,
    currentUserId: 'demo-student',
    equipment,
    reservations: [...sampleReservations, reservation],
    transactions: [{
      id: 'TXN-2Q8M6L',
      reservationId,
      amount: reservation.totalCost,
      rentalFee: reservation.rentalFee,
      deposit: reservation.deposit,
      equipmentName: reservation.equipmentName,
      equipmentCode: reservation.equipmentCode,
      ownershipType: reservation.ownershipType,
      ownerId: reservation.ownerId,
      ownerName: reservation.ownerName,
      commissionPercent: reservation.commissionPercent,
      commissionAmount: reservation.commissionAmount,
      platformCommission: reservation.platformCommission,
      commissionApplicable: reservation.commissionApplicable,
      ownerEarnings: reservation.ownerEarnings,
      staffOwnerEarnings: reservation.staffOwnerEarnings,
      companyOwnedRevenue: reservation.companyOwnedRevenue,
      method: reservation.paymentMethod,
      status: reservation.paymentStatus,
      paymentStatus: reservation.paymentStatus,
      transactionStatus: reservation.transactionStatus,
      payoutStatus: reservation.payoutStatus,
      rentalFeeStatus: reservation.rentalFeeStatus,
      depositStatus: reservation.depositStatus,
      timestamp: new Date().toISOString(),
      reference: 'MAYA-CR-241-001',
    }, ...sampleTransactions],
    inspections: [],
    incidents: [],
    expenses: [],
    settings: { commissionPercent: DEFAULT_COMMISSION_PERCENT },
    adminSession: null,
    activity: [{
      id: 'ACT-001',
      action: 'Reservation submitted',
      referenceId: reservationId,
      description: 'Demo renter requested a Canon EOS 250D booking.',
      timestamp: new Date().toISOString(),
    }, ...sampleReservations.map((sample) => ({
      id: `ACT-${sample.id}`,
      action: 'Sample rental completed',
      referenceId: sample.id,
      description: `${sample.ownershipType} ownership example completed at ₱500 rental fee.`,
      timestamp: sample.returnTimestamp,
    }))],
    notifications: [{
      id: 'NTF-001',
      userId: ownerId,
      message: `New reservation request ${reservationId} for Canon EOS 250D.`,
      timestamp: new Date().toISOString(),
      read: false,
    }],
  }
}

export function hasDateConflict(reservations, equipmentId, startDate, returnDate, excludeId) {
  return reservations.some((reservation) =>
    (reservation.equipmentId === equipmentId ||
      (reservation.reservationStatus === 'Backup Proposed' && reservation.backupEquipmentId === equipmentId)) &&
    reservation.id !== excludeId &&
    !['Rejected', 'Cancelled', 'Completed'].includes(reservation.reservationStatus) &&
    reservation.startDate <= returnDate &&
    reservation.returnDate >= startDate
  )
}

export function isAvailableForDates(state, equipmentItem, startDate, returnDate, excludeReservationId) {
  if (!equipmentItem || !startDate || !returnDate || startDate > returnDate) return false
  if (equipmentItem.currentStatus === 'Temporarily Unavailable') return false
  if (startDate < equipmentItem.availableFrom || returnDate > equipmentItem.availableTo) return false
  if ((equipmentItem.unavailableDates || []).some((date) => date >= startDate && date <= returnDate)) return false
  return !hasDateConflict(state.reservations, equipmentItem.id, startDate, returnDate, excludeReservationId)
}

export function recordActivity(state, action, referenceId, description) {
  return {
    ...state,
    activity: [{
      id: `ACT-${Date.now()}`,
      action,
      referenceId,
      description,
      timestamp: new Date().toISOString(),
    }, ...state.activity],
  }
}

export function formatLocalDate(date) {
  return date.toLocaleString()
}
