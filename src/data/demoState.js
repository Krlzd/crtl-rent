import { equipment as seedEquipment } from './equipment.js'
import { DEFAULT_COMMISSION_PERCENT } from './adminConfig.js'

export const STORAGE_KEY = 'ctrl-rent-demo-v1'
export const EMAIL_DOMAINS = ['student.example.edu.ph', 'example.edu.ph']
export const SECURITY_DEPOSIT = 1000

export function commissionBreakdown(rentalFee, commissionPercent = DEFAULT_COMMISSION_PERCENT) {
  const platformCommission = Math.round(rentalFee * commissionPercent) / 100
  return {
    platformCommission,
    ownerEarnings: rentalFee - platformCommission,
  }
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
      id: 'booth-team',
      name: 'CTRL + RENT Booth Team',
      email: 'booth@example.edu.ph',
      verified: true,
      role: 'staff',
    },
  ]

  const equipment = [...seedEquipment, ...backupInventory].map((item) => {
    const ownerId = item.id.startsWith('backup-')
      ? 'booth-team'
      : `owner-${slug(item.owner.name)}`
    const isBackup = item.id.startsWith('backup-')
    return {
      ...item,
      ownerId,
      source: isBackup ? 'organization' : 'student',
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
    startDate: offsetDate(7),
    returnDate: offsetDate(8),
    rentalDays: 2,
    rentalFee: equipmentItem.pricePerDay * 2,
    totalCost: equipmentItem.pricePerDay * 2 + SECURITY_DEPOSIT,
    commissionPercent: DEFAULT_COMMISSION_PERCENT,
    ...commissionBreakdown(equipmentItem.pricePerDay * 2),
    deposit: SECURITY_DEPOSIT,
    rentalFeeStatus: 'Awaiting Collection',
    paymentMethod: 'Maya',
    paymentStatus: 'Awaiting Booth Verification',
    depositStatus: 'Awaiting Collection',
    reservationStatus: 'Reservation Pending',
    privacyAcknowledged: false,
    agreementAcknowledged: true,
    backupEquipmentId: null,
    createdAt: new Date().toISOString(),
    pickupTimestamp: null,
    returnTimestamp: null,
  }

  return {
    users,
    currentUserId: 'demo-student',
    equipment,
    reservations: [reservation],
    transactions: [{
      id: 'TXN-2Q8M6L',
      reservationId,
      amount: reservation.totalCost,
      rentalFee: reservation.rentalFee,
      deposit: reservation.deposit,
      platformCommission: reservation.platformCommission,
      ownerEarnings: reservation.ownerEarnings,
      method: reservation.paymentMethod,
      status: reservation.paymentStatus,
      rentalFeeStatus: reservation.rentalFeeStatus,
      depositStatus: reservation.depositStatus,
      timestamp: new Date().toISOString(),
      reference: 'MAYA-CR-241-001',
    }],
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
    }],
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
