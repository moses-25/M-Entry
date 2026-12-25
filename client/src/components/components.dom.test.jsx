import { afterEach, test } from 'vitest'
import assert from 'node:assert/strict'
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router'
import {
  Badge,
  Button,
  ButtonLink,
  Card,
  Container,
  FormField,
  Input,
  SkipLink,
  Spinner,
  Textarea,
} from './index.js'

afterEach(() => {
  cleanup()
})

test('Badge exposes readable text and semantic variants', () => {
  const { container } = render(
    <>
      <Badge>Draft</Badge>
      <Badge variant="danger">Cancelled</Badge>
    </>,
  )

  assert.equal(screen.getByText('Draft').textContent, 'Draft')
  assert.equal(screen.getByText('Cancelled').textContent, 'Cancelled')
  assert.match(container.innerHTML, /color-danger/)
})

test('Button renders a native button with disabled and loading semantics', () => {
  render(
    <Button type="submit" loading>
      Saving
    </Button>,
  )

  const button = screen.getByRole('button', { name: 'Saving' })
  assert.equal(button.getAttribute('type'), 'submit')
  assert.equal(button.disabled, true)
  assert.equal(button.getAttribute('aria-disabled'), 'true')
  assert.equal(button.getAttribute('aria-busy'), 'true')
})

test('ButtonLink renders an accessible router link with the target path', () => {
  render(
    <MemoryRouter>
      <ButtonLink to="/events" variant="secondary">
        Browse events
      </ButtonLink>
    </MemoryRouter>,
  )

  const link = screen.getByRole('link', { name: 'Browse events' })
  assert.equal(link.getAttribute('href'), '/events')
})

test('Card, Container, and Spinner preserve semantic markup and status labels', () => {
  const { container } = render(
    <Container as="main" aria-label="Wrapper">
      <Card as="section" raised aria-labelledby="card-heading">
        <h2 id="card-heading">Summary</h2>
        <Spinner label="Loading summary" />
      </Card>
    </Container>,
  )

  assert.ok(container.querySelector('main[aria-label="Wrapper"]'))
  assert.ok(
    container.querySelector('section[aria-labelledby="card-heading"]'),
  )
  const spinner = screen.getByRole('status', { name: 'Loading summary' })
  assert.ok(spinner)
})

test('FormField wires labels, required state, and error descriptions to inputs', () => {
  render(
    <FormField
      id="attendee-email"
      label="Email address"
      error="Enter a valid email address."
      required
    >
      <Input
        id="attendee-email"
        name="email"
        type="email"
        error
      />
    </FormField>,
  )

  const input = screen.getByLabelText(/Email address/)
  const error = screen.getByText('Enter a valid email address.')

  assert.equal(input.getAttribute('id'), 'attendee-email')
  assert.equal(input.getAttribute('name'), 'email')
  assert.equal(input.getAttribute('type'), 'email')
  assert.equal(input.required, true)
  assert.equal(input.getAttribute('aria-invalid'), 'true')
  assert.equal(input.getAttribute('aria-describedby'), error.getAttribute('id'))
  assert.match(screen.getByText('(required)').className, /sr-only/)
})

test('FormField supports textarea controls and helper text without an error', () => {
  render(
    <FormField
      id="notes"
      label="Notes"
      helperText="Optional attendee instructions."
    >
      <Textarea id="notes" rows={2} />
    </FormField>,
  )

  const textarea = screen.getByLabelText('Notes')
  const helper = screen.getByText('Optional attendee instructions.')

  assert.equal(textarea.tagName, 'TEXTAREA')
  assert.equal(textarea.rows, 2)
  assert.equal(textarea.getAttribute('aria-describedby'), helper.getAttribute('id'))
  assert.equal(textarea.hasAttribute('aria-invalid'), false)
})

test('SkipLink moves keyboard focus to the main content target', () => {
  render(
    <>
      <SkipLink />
      <main id="main-content" tabIndex={-1}>
        Main content
      </main>
    </>,
  )

  const skipLink = screen.getByRole('link', { name: 'Skip to main content' })
  const main = screen.getByRole('main')
  fireEvent.click(skipLink)

  assert.equal(document.activeElement, main)
})

test('form controls use the accessible control boundary token', () => {
  render(
    <>
      <Input aria-label="Event title" />
      <Textarea aria-label="Description" />
    </>,
  )

  assert.match(
    screen.getByLabelText('Event title').className,
    /border-\(--color-border-control\)/,
  )
  assert.match(
    screen.getByLabelText('Description').className,
    /border-\(--color-border-control\)/,
  )
})

test('form controls apply cobalt hover and focus border token in non-error state', () => {
  render(
    <>
      <Input aria-label="Event title" />
      <Textarea aria-label="Description" />
    </>,
  )

  assert.match(
    screen.getByLabelText('Event title').className,
    /hover:border-\(--color-cobalt-border\)/,
  )
  assert.match(
    screen.getByLabelText('Description').className,
    /hover:border-\(--color-cobalt-border\)/,
  )
})

test('form controls in error state use danger border token on all interaction states', () => {
  render(
    <>
      <Input aria-label="Event title" error />
      <Textarea aria-label="Description" error />
    </>,
  )

  const input = screen.getByLabelText('Event title')
  const textarea = screen.getByLabelText('Description')

  assert.match(input.className, /border-\(--color-danger\)/)
  assert.match(textarea.className, /border-\(--color-danger\)/)
  // hover and focus must also remain danger, not revert to cobalt
  assert.match(input.className, /hover:border-\(--color-danger\)/)
  assert.match(textarea.className, /hover:border-\(--color-danger\)/)
})

test('Badge success and warning variants use named badge tokens', () => {
  const { container } = render(
    <>
      <Badge variant="success">Confirmed</Badge>
      <Badge variant="warning">Limited</Badge>
    </>,
  )

  assert.match(container.innerHTML, /color-success-badge-bg/)
  assert.match(container.innerHTML, /color-warning-badge-bg/)
  assert.match(container.innerHTML, /color-success-badge-border/)
  assert.match(container.innerHTML, /color-warning-badge-border/)
})
