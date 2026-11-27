import assert from 'node:assert/strict'
import test from 'node:test'
import {
  commissionBreakdown,
  createDemoState,
  hasDateConflict,
  heldDepositTotal,
  isAvailableForDates,
  rentalFinancialSummary,
} from './demoState.js'

const equipment = {
  id: 'camera-1',
  currentStatus: 'Available',
  availableFrom: '2026-11-01',
  availableTo: '2026-12-31',
  unavailableDates: ['2026-11-20'],
}

test('prevents overlapping reservations but allows adjacent dates', () => {
  const reservations = [{
    id: 'booking-1',
    equipmentId: equipment.id,
    startDate: '2026-11-10',
    returnDate: '2026-11-12',
    reservationStatus: 'Reservation Pending',
  }]

  assert.equal(hasDateConflict(reservations, equipment.id, '2026-11-12', '2026-11-14'), true)
  assert.equal(hasDateConflict(reservations, equipment.id, '2026-11-13', '2026-11-14'), false)
})

test('does not block dates for a completed reservation', () => {
  const reservations = [{
    id: 'booking-1',
    equipmentId: equipment.id,
    startDate: '2026-11-10',
    returnDate: '2026-11-12',
    reservationStatus: 'Completed',
  }]

  assert.equal(hasDateConflict(reservations, equipment.id, '2026-11-11', '2026-11-11'), false)
})

test('holds proposed backup dates until renter accepts or declines', () => {
  const reservations = [{
    id: 'booking-1',
    equipmentId: 'original-camera',
    backupEquipmentId: equipment.id,
    startDate: '2026-11-14',
    returnDate: '2026-11-15',
    reservationStatus: 'Backup Proposed',
  }]

  assert.equal(hasDateConflict(reservations, equipment.id, '2026-11-14', '2026-11-15'), true)
  assert.equal(hasDateConflict(reservations, 'original-camera', '2026-11-14', '2026-11-15'), true)
  assert.equal(hasDateConflict(reservations, equipment.id, '2026-11-14', '2026-11-15', 'booking-1'), false)
})

test('respects equipment availability windows and owner blackout dates', () => {
  const state = { reservations: [] }

  assert.equal(isAvailableForDates(state, equipment, '2026-11-15', '2026-11-16'), true)
  assert.equal(isAvailableForDates(state, equipment, '2026-11-20', '2026-11-20'), false)
  assert.equal(isAvailableForDates(state, equipment, '2027-01-01', '2027-01-02'), false)
})

test('splits commission from owner earnings without including the security deposit', () => {
  assert.deepEqual(commissionBreakdown(450, 10), {
    commissionPercent: 10,
    commissionAmount: 45,
    platformCommission: 45,
    commissionApplicable: true,
    ownerEarnings: 405,
    staffOwnerEarnings: 0,
    companyOwnedRevenue: 0,
  })
})

test('applies separate peer, staff, and company earnings rules', () => {
  assert.equal(commissionBreakdown(500).platformCommission, 150)
  assert.deepEqual(commissionBreakdown(500, 30, 'staff'), {
    commissionPercent: 0,
    commissionAmount: 0,
    platformCommission: 0,
    commissionApplicable: false,
    ownerEarnings: 500,
    staffOwnerEarnings: 500,
    companyOwnedRevenue: 0,
  })
  assert.deepEqual(commissionBreakdown(500, 30, 'company'), {
    commissionPercent: 0,
    commissionAmount: 0,
    platformCommission: 0,
    commissionApplicable: false,
    ownerEarnings: 0,
    staffOwnerEarnings: 0,
    companyOwnedRevenue: 500,
  })
})

test('summarizes completed rentals without counting staff earnings as company revenue', () => {
  const reservations = [
    { id: 'peer', reservationStatus: 'Completed', ownershipType: 'peer', rentalFee: 500, ownerEarnings: 350, payoutStatus: 'Pending' },
    { id: 'staff', reservationStatus: 'Completed', ownershipType: 'staff', rentalFee: 500, ownerEarnings: 500, staffOwnerEarnings: 500, payoutStatus: 'Pending' },
    { id: 'company', reservationStatus: 'Completed', ownershipType: 'company', rentalFee: 500, companyOwnedRevenue: 500, payoutStatus: 'Not Applicable' },
    { id: 'unpaid', reservationStatus: 'Completed', ownershipType: 'peer', rentalFee: 500 },
  ]
  const transactions = [
    { reservationId: 'peer', status: 'Held by CTRL + RENT', paymentStatus: 'Held by CTRL + RENT', commissionPercent: 30, commissionAmount: 150, ownerEarnings: 350, payoutStatus: 'Pending' },
    { reservationId: 'staff', status: 'Held by CTRL + RENT', paymentStatus: 'Held by CTRL + RENT', ownershipType: 'staff', ownerEarnings: 500, staffOwnerEarnings: 500, payoutStatus: 'Pending' },
    { reservationId: 'company', status: 'Held by CTRL + RENT', paymentStatus: 'Held by CTRL + RENT', ownershipType: 'company', companyOwnedRevenue: 500, payoutStatus: 'Not Applicable' },
    { reservationId: 'unpaid', status: 'Awaiting Booth Verification' },
  ]
  const summary = rentalFinancialSummary(reservations, transactions, [{ amount: 50 }])

  assert.equal(summary.totalRentalVolume, 1500)
  assert.equal(summary.platformCommissionRevenue, 150)
  assert.equal(summary.staffEquipmentEarnings, 500)
  assert.equal(summary.companyOwnedEquipmentRevenue, 500)
  assert.equal(summary.peerOwnerPayouts, 350)
  assert.equal(summary.staffPayoutsPending, 500)
  assert.equal(summary.companyRevenue, 650)
  assert.equal(summary.netCompanyProfit, 600)
  assert.equal(summary.completedRentals, 3)
})

test('seeds matching peer, staff, and company financial examples', () => {
  const state = createDemoState()
  const summary = rentalFinancialSummary(state.reservations, state.transactions, state.expenses)

  assert.equal(summary.totalRentalVolume, 1500)
  assert.equal(summary.platformCommissionRevenue, 150)
  assert.equal(summary.staffEquipmentEarnings, 500)
  assert.equal(summary.companyOwnedEquipmentRevenue, 500)
  assert.equal(summary.peerPayoutsPending, 350)
  assert.equal(summary.staffPayoutsPending, 500)
  assert.equal(summary.companyRevenue, 650)
  assert.equal(summary.netCompanyProfit, 650)
})

test('only counts a deposit as held when its payment was collected', () => {
  const reservations = [
    { id: 'pending', deposit: 1000, depositStatus: 'Held' },
    { id: 'collected', deposit: 1000, depositStatus: 'Held' },
    { id: 'refunded', deposit: 1000, depositStatus: 'Refunded' },
  ]
  const transactions = [
    { reservationId: 'pending', status: 'Awaiting Booth Verification' },
    { reservationId: 'collected', status: 'Held by CTRL + RENT' },
    { reservationId: 'refunded', status: 'Refunded' },
  ]

  assert.equal(heldDepositTotal(reservations, transactions), 1000)
})

test('counts a collected deposit while refund processing is pending', () => {
  assert.equal(heldDepositTotal(
    [{ id: 'booking-1', deposit: 1000, depositStatus: 'Refund Pending' }],
    [{ reservationId: 'booking-1', status: 'Refund Pending' }]
  ), 1000)
})
