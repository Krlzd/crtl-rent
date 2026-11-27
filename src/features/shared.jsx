export const makeReference = (prefix) =>
  `${prefix}-${Math.random().toString(36).slice(2, 8).toUpperCase()}`

export const dateOnly = (date = new Date()) => {
  const local = new Date(date)
  local.setMinutes(local.getMinutes() - local.getTimezoneOffset())
  return local.toISOString().slice(0, 10)
}

export const rentalDays = (startDate, returnDate) =>
  Math.max(1, Math.ceil((new Date(`${returnDate}T12:00:00`) - new Date(`${startDate}T12:00:00`)) / 86400000) + 1)

export const formatMoney = (value) => `₱${Number(value || 0).toLocaleString('en-PH')}`

export const statusClass = (value = '') =>
  `state-pill state-${value.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`

export function StatusPill({ value }) {
  return <span className={statusClass(value)}>{value}</span>
}

export function activityEntry(action, referenceId, description) {
  return {
    id: makeReference('ACT'),
    action,
    referenceId,
    description,
    timestamp: new Date().toISOString(),
  }
}

export function notificationEntry(userId, message) {
  return {
    id: makeReference('NTF'),
    userId,
    message,
    timestamp: new Date().toISOString(),
    read: false,
  }
}

export function userName(state, userId) {
  return state.users.find((user) => user.id === userId)?.name || 'Unknown demo user'
}

export function reservationItem(state, reservation) {
  return state.equipment.find((item) => item.id === reservation.equipmentId)
}

export function reservationsForUser(state, userId) {
  return state.reservations.filter((reservation) =>
    reservation.renterId === userId || reservation.ownerId === userId
  )
}
