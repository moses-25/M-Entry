import test from 'node:test'
import assert from 'node:assert/strict'
import {
  TICKET_TIER_FIELD_LIMITS,
  buildTicketTierPayload,
  formatPriceMinorForInput,
  parsePriceToMinorUnits,
  toTicketTierDateTimeLocalValue,
  validateTicketTierForm,
  validateTicketTierPayload,
} from './ticketTierValidation.js'

const VALID_FORM_VALUES = {
  name: '  Early Bird  ',
  price: '1500.50',
  totalQuantity: '150',
  saleStartsAt: '2027-01-01T09:00',
  saleEndsAt: '2027-03-01T18:00',
}

test('validateTicketTierForm reports required ticket category fields', () => {
  const errors = validateTicketTierForm({})

  assert.equal(errors.name, 'Enter a ticket category name.')
  assert.equal(errors.price, 'Enter a ticket price.')
  assert.equal(errors.totalQuantity, 'Enter a total ticket quantity.')
  assert.equal(errors.saleStartsAt, 'Enter a valid sale start date and time.')
  assert.equal(errors.saleEndsAt, 'Enter a valid sale end date and time.')
})

test('validateTicketTierForm enforces the name limit', () => {
  const errors = validateTicketTierForm({
    ...VALID_FORM_VALUES,
    name: 'a'.repeat(TICKET_TIER_FIELD_LIMITS.name + 1),
  })

  assert.match(errors.name, /100 characters or fewer/)
})

test('validateTicketTierForm validates price precision and non-negative amounts', () => {
  assert.match(
    validateTicketTierForm({ ...VALID_FORM_VALUES, price: '.50' }).price,
    /up to two decimal places/,
  )
  assert.match(
    validateTicketTierForm({ ...VALID_FORM_VALUES, price: '10.999' }).price,
    /up to two decimal places/,
  )
  assert.match(
    validateTicketTierForm({ ...VALID_FORM_VALUES, price: '-20' }).price,
    /up to two decimal places/,
  )
  assert.equal(
    validateTicketTierForm({ ...VALID_FORM_VALUES, price: '0' }).price,
    undefined,
  )
})

test('validateTicketTierForm requires a whole quantity not below locked inventory', () => {
  assert.equal(
    validateTicketTierForm({ ...VALID_FORM_VALUES, totalQuantity: '12.5' })
      .totalQuantity,
    'Enter a whole number of tickets.',
  )

  const errors = validateTicketTierForm(
    { ...VALID_FORM_VALUES, totalQuantity: '91' },
    { lockedQuantity: 92 },
  )
  assert.match(errors.totalQuantity, /92 held and sold tickets/)
})

test('validateTicketTierForm requires the sale window to end after it starts', () => {
  const errors = validateTicketTierForm({
    ...VALID_FORM_VALUES,
    saleStartsAt: '2027-03-01T18:00',
    saleEndsAt: '2027-03-01T18:00',
  })

  assert.match(errors.saleEndsAt, /must be after/)
})

test('validateTicketTierForm accepts valid values', () => {
  assert.deepEqual(validateTicketTierForm(VALID_FORM_VALUES), {})
  assert.deepEqual(
    validateTicketTierForm(VALID_FORM_VALUES, { lockedQuantity: 92 }),
    {},
  )
})

test('price parsing converts major units to integer minor units without floats', () => {
  assert.equal(parsePriceToMinorUnits('1500'), 150000)
  assert.equal(parsePriceToMinorUnits('1500.5'), 150050)
  assert.equal(parsePriceToMinorUnits('1500.05'), 150005)
  assert.equal(parsePriceToMinorUnits('0.01'), 1)
  assert.equal(parsePriceToMinorUnits('0'), 0)
  assert.equal(parsePriceToMinorUnits('1.234'), null)
  assert.equal(parsePriceToMinorUnits('.50'), null)
  assert.equal(parsePriceToMinorUnits('-1'), null)
  assert.equal(parsePriceToMinorUnits('abc'), null)
})

test('price formatting returns a two-decimal major-unit input value', () => {
  assert.equal(formatPriceMinorForInput(150000), '1500.00')
  assert.equal(formatPriceMinorForInput(150005), '1500.05')
  assert.equal(formatPriceMinorForInput(0), '0.00')
  assert.equal(formatPriceMinorForInput(-1), '')
  assert.equal(formatPriceMinorForInput(undefined), '')
})

test('buildTicketTierPayload trims text, converts price, and normalizes dates', () => {
  const payload = buildTicketTierPayload(VALID_FORM_VALUES)

  assert.deepEqual(payload, {
    name: 'Early Bird',
    priceMinor: 150050,
    totalQuantity: 150,
    saleStartsAt: new Date(VALID_FORM_VALUES.saleStartsAt).toISOString(),
    saleEndsAt: new Date(VALID_FORM_VALUES.saleEndsAt).toISOString(),
  })
})

test('validateTicketTierPayload rejects malformed server payloads', () => {
  const errors = validateTicketTierPayload({
    name: ' ',
    priceMinor: -1,
    totalQuantity: 1.5,
    saleStartsAt: 'bad',
    saleEndsAt: '',
  })

  assert.equal(errors.name, 'Enter a ticket category name.')
  assert.match(errors.priceMinor, /non-negative amount in minor units/)
  assert.equal(errors.totalQuantity, 'Enter a whole number of tickets.')
  assert.equal(errors.saleStartsAt, 'Enter a valid sale start date and time.')
  assert.equal(errors.saleEndsAt, 'Enter a valid sale end date and time.')
})

test('ticket tier date input values round-trip their instant', () => {
  const isoValue = '2027-01-01T09:00:00.000Z'
  const localValue = toTicketTierDateTimeLocalValue(isoValue)

  assert.match(localValue, /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/)
  assert.equal(new Date(localValue).toISOString(), isoValue)
})
