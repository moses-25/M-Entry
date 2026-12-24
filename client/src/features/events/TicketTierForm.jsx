import { useState } from 'react'
import { Button, Card, FormField, Input } from '../../components/index.js'
import {
  MOCK_TICKET_CURRENCY,
  TicketTierServiceError,
  createEventTicketTier,
  updateEventTicketTier,
} from './mockTicketTiers.js'
import {
  TICKET_TIER_FIELD_LIMITS,
  TICKET_TIER_FIELD_ORDER,
  buildTicketTierPayload,
  formatPriceMinorForInput,
  toTicketTierDateTimeLocalValue,
  validateTicketTierForm,
} from './ticketTierValidation.js'

const FIELD_IDS = Object.freeze({
  name: 'ticket-tier-name',
  price: 'ticket-tier-price',
  totalQuantity: 'ticket-tier-total-quantity',
  saleStartsAt: 'ticket-tier-sale-starts-at',
  saleEndsAt: 'ticket-tier-sale-ends-at',
})

const SERVER_FIELD_MAP = Object.freeze({
  name: 'name',
  priceMinor: 'price',
  totalQuantity: 'totalQuantity',
  saleStartsAt: 'saleStartsAt',
  saleEndsAt: 'saleEndsAt',
})

function getInitialValues(tier) {
  if (!tier) {
    return {
      name: '',
      price: '',
      totalQuantity: '',
      saleStartsAt: '',
      saleEndsAt: '',
    }
  }
  return {
    name: tier.name,
    price: formatPriceMinorForInput(tier.priceMinor),
    totalQuantity: String(tier.totalQuantity),
    saleStartsAt: toTicketTierDateTimeLocalValue(tier.saleStartsAt),
    saleEndsAt: toTicketTierDateTimeLocalValue(tier.saleEndsAt),
  }
}

function focusField(field) {
  document.getElementById(FIELD_IDS[field])?.focus()
}

function FormStatus({ status }) {
  if (!status) {
    return null
  }
  return (
    <p
      role="alert"
      className="rounded-(--radius-md) border border-(--color-danger) bg-(--color-danger-badge-bg) px-4 py-3 text-sm text-(--color-danger-badge-text)"
    >
      {status}
    </p>
  )
}

export function TicketTierForm({
  tier,
  eventId,
  userId,
  organizationId,
  onSaved,
  onCancel,
}) {
  const isEditing = Boolean(tier)
  const lockedQuantity = tier
    ? tier.heldQuantity + tier.soldQuantity
    : 0
  const currency = tier?.currency ?? MOCK_TICKET_CURRENCY
  const [values, setValues] = useState(() => getInitialValues(tier))
  const [errors, setErrors] = useState({})
  const [status, setStatus] = useState(null)
  const [isSubmitting, setIsSubmitting] = useState(false)

  function updateErrorsForFields(currentErrors, nextValues, fieldNames) {
    const validation = validateTicketTierForm(nextValues, { lockedQuantity })
    const nextErrors = { ...currentErrors }
    for (const field of fieldNames) {
      if (validation[field]) {
        nextErrors[field] = validation[field]
      } else {
        delete nextErrors[field]
      }
    }
    return nextErrors
  }

  function handleChange(event) {
    const { name, value } = event.target
    const nextValues = { ...values, [name]: value }
    setValues(nextValues)
    setStatus(null)

    const affectedFields =
      name === 'saleStartsAt' || name === 'saleEndsAt'
        ? ['saleStartsAt', 'saleEndsAt']
        : [name]
    setErrors((currentErrors) => {
      if (!affectedFields.some((field) => currentErrors[field])) {
        return currentErrors
      }
      return updateErrorsForFields(currentErrors, nextValues, affectedFields)
    })
  }

  function handleBlur(event) {
    const { name } = event.target
    const affectedFields =
      name === 'saleStartsAt' || name === 'saleEndsAt'
        ? ['saleStartsAt', 'saleEndsAt']
        : [name]
    setErrors((currentErrors) =>
      updateErrorsForFields(currentErrors, values, affectedFields),
    )
  }

  async function handleSubmit(event) {
    event.preventDefault()
    if (isSubmitting) {
      return
    }

    const nextErrors = validateTicketTierForm(values, { lockedQuantity })
    setErrors(nextErrors)
    const firstInvalidField = TICKET_TIER_FIELD_ORDER.find(
      (field) => nextErrors[field],
    )
    if (firstInvalidField) {
      setStatus(null)
      focusField(firstInvalidField)
      return
    }

    setStatus(null)
    setIsSubmitting(true)
    const payload = buildTicketTierPayload(values)

    try {
      const savedTier = isEditing
        ? await updateEventTicketTier(
            userId,
            organizationId,
            eventId,
            tier.tierId,
            payload,
          )
        : await createEventTicketTier(
            userId,
            organizationId,
            eventId,
            payload,
          )
      onSaved(savedTier, isEditing)
    } catch (error) {
      if (error instanceof TicketTierServiceError) {
        const clientFieldErrors = {}
        for (const [serverField, message] of Object.entries(
          error.fieldErrors ?? {},
        )) {
          const clientField = SERVER_FIELD_MAP[serverField]
          if (clientField) {
            clientFieldErrors[clientField] = message
          }
        }
        if (Object.keys(clientFieldErrors).length > 0) {
          setErrors(clientFieldErrors)
          const firstServerField = TICKET_TIER_FIELD_ORDER.find(
            (field) => clientFieldErrors[field],
          )
          if (firstServerField) {
            focusField(firstServerField)
          }
        }
        setStatus(error.message)
      } else {
        setStatus('Unable to save the ticket category. Please try again.')
      }
    } finally {
      setIsSubmitting(false)
    }
  }

  return (
    <Card as="form" noValidate onSubmit={handleSubmit}>
      <h2 className="mb-1 text-2xl">
        {isEditing ? `Edit ${tier.name}` : 'Add ticket category'}
      </h2>
      <p className="mb-5 text-sm text-(--color-text-muted)">
        {isEditing
          ? `${lockedQuantity} tickets are held or sold. Total capacity must include them.`
          : `Define a category, price in ${currency}, capacity, and sale window for this event.`}
      </p>

      <div className="flex flex-col gap-5">
        <FormStatus status={status} />

        <FormField
          id={FIELD_IDS.name}
          label="Category name"
          error={errors.name}
          required
        >
          <Input
            id={FIELD_IDS.name}
            name="name"
            type="text"
            autoComplete="off"
            placeholder="e.g. Early Bird"
            maxLength={TICKET_TIER_FIELD_LIMITS.name}
            value={values.name}
            disabled={isSubmitting}
            error={Boolean(errors.name)}
            onChange={handleChange}
            onBlur={handleBlur}
            autoFocus
          />
        </FormField>

        <div className="grid gap-5 sm:grid-cols-2">
          <FormField
            id={FIELD_IDS.price}
            label={`Price (${currency})`}
            helperText="Enter the amount with up to two decimal places."
            error={errors.price}
            required
          >
            <Input
              id={FIELD_IDS.price}
              name="price"
              type="text"
              inputMode="decimal"
              autoComplete="off"
              placeholder="1500.00"
              value={values.price}
              disabled={isSubmitting}
              error={Boolean(errors.price)}
              onChange={handleChange}
              onBlur={handleBlur}
            />
          </FormField>

          <FormField
            id={FIELD_IDS.totalQuantity}
            label="Total quantity"
            helperText={
              isEditing
                ? `${tier.heldQuantity} held + ${tier.soldQuantity} sold tickets must be included.`
                : 'Total tickets available to sell in this category.'
            }
            error={errors.totalQuantity}
            required
          >
            <Input
              id={FIELD_IDS.totalQuantity}
              name="totalQuantity"
              type="number"
              min={lockedQuantity}
              step="1"
              inputMode="numeric"
              placeholder="150"
              value={values.totalQuantity}
              disabled={isSubmitting}
              error={Boolean(errors.totalQuantity)}
              onChange={handleChange}
              onBlur={handleBlur}
            />
          </FormField>
        </div>

        <div className="grid gap-5 sm:grid-cols-2">
          <FormField
            id={FIELD_IDS.saleStartsAt}
            label="Sale starts"
            helperText="Enter the sale start in your local time."
            error={errors.saleStartsAt}
            required
          >
            <Input
              id={FIELD_IDS.saleStartsAt}
              name="saleStartsAt"
              type="datetime-local"
              value={values.saleStartsAt}
              disabled={isSubmitting}
              error={Boolean(errors.saleStartsAt)}
              onChange={handleChange}
              onBlur={handleBlur}
            />
          </FormField>

          <FormField
            id={FIELD_IDS.saleEndsAt}
            label="Sale ends"
            helperText="Enter the sale end in your local time."
            error={errors.saleEndsAt}
            required
          >
            <Input
              id={FIELD_IDS.saleEndsAt}
              name="saleEndsAt"
              type="datetime-local"
              value={values.saleEndsAt}
              disabled={isSubmitting}
              error={Boolean(errors.saleEndsAt)}
              onChange={handleChange}
              onBlur={handleBlur}
            />
          </FormField>
        </div>
      </div>

      <div className="mt-6 flex flex-wrap gap-3 border-t border-(--color-border-subtle) pt-6">
        <Button type="submit" loading={isSubmitting}>
          {isSubmitting
            ? isEditing
              ? 'Saving changes…'
              : 'Adding category…'
            : isEditing
              ? 'Save changes'
              : 'Add ticket category'}
        </Button>
        <Button
          type="button"
          variant="secondary"
          onClick={onCancel}
          disabled={isSubmitting}
        >
          Cancel
        </Button>
      </div>
    </Card>
  )
}
