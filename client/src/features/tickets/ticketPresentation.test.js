import test from 'node:test'
import assert from 'node:assert/strict'
import { TICKET_STATUS } from './mockTickets.js'
import {
  getTicketStatusBadgeVariant,
  getTicketStatusLabel,
  hasServerCredential,
} from './ticketPresentation.js'

test('ticket status presentation uses semantic labels and badge variants', () => {
  assert.equal(getTicketStatusLabel(TICKET_STATUS.ISSUED), 'Issued')
  assert.equal(getTicketStatusLabel(TICKET_STATUS.SCANNED), 'Checked in')
  assert.equal(getTicketStatusBadgeVariant(TICKET_STATUS.ISSUED), 'lime')
  assert.equal(getTicketStatusBadgeVariant(TICKET_STATUS.REFUNDED), 'danger')
  assert.equal(getTicketStatusBadgeVariant('unknown'), 'default')
})

test('credential presentation depends only on a server-provided payload', () => {
  assert.equal(hasServerCredential({ qrPayload: 'mock-payload' }), true)
  assert.equal(hasServerCredential({ qrPayload: '' }), false)
  assert.equal(hasServerCredential({ qrPayload: null }), false)
  assert.equal(hasServerCredential({}), false)
  assert.equal(hasServerCredential(null), false)
})
