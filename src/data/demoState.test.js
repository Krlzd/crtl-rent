import assert from 'node:assert/strict'
import test from 'node:test'
import { hasDateConflict, isAvailableForDates } from './demoState.js'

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
