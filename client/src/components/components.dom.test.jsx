import { afterEach, test } from 'vitest'
import assert from 'node:assert/strict'
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router'
import {
  Alert,
  Badge,
  Button,
  ButtonLink,
  Card,
  Container,
  FormField,
  Input,
  Select,
  SkipLink,
  Spinner,
  Textarea,
} from './index.js'
import { getSelectClassName } from './Input/fieldStyles.js'
import { AuthLayout } from '../features/auth/components/AuthLayout.jsx'
import { LandingPage } from '../features/landing/LandingPage.jsx'
import { NotFoundPage } from '../features/not-found/NotFoundPage.jsx'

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
  assert.match(link.className, /\bno-underline\b/)
  assert.match(link.className, /\bhover:no-underline\b/)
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

test('Badge cobalt variant uses a 3:1-compliant border token', () => {
  const { container } = render(<Badge variant="cobalt">Info</Badge>)

  assert.match(container.innerHTML, /border-\(--color-cobalt-border\)/)
  assert.doesNotMatch(container.innerHTML, /border-\(--color-brand-cobalt\)/)
})

test('Alert renders semantic variants, titles, and roles', () => {
  render(
    <>
      <Alert role="note" variant="info" title="Mock data">
        <p className="mt-1">Static notice body.</p>
      </Alert>
      <Alert role="alert" variant="danger">
        Failure body.
      </Alert>
      <Alert variant="success">Saved.</Alert>
      <Alert variant="warning">Careful.</Alert>
    </>,
  )

  const note = screen.getByRole('note')
  const alert = screen.getByRole('alert')
  const success = screen.getByText('Saved.').closest('[role="status"]')
  const warning = screen.getByText('Careful.').closest('[role="status"]')

  assert.match(screen.getByText('Mock data').className, /\bfont-semibold\b/)
  assert.ok(note.textContent.includes('Static notice body.'))
  assert.equal(alert.textContent, 'Failure body.')
  assert.ok(success)
  assert.ok(warning)
  assert.match(note.className, /color-cobalt-border/)
  assert.match(alert.className, /color-danger/)
  assert.match(success.className, /color-success/)
  assert.match(warning.className, /color-warning/)
})

test('Select wraps the shared select grammar with error state and chevron', () => {
  render(
    <FormField
      id="attendee-role"
      label="Role"
      error="Choose a role."
      required
    >
      <Select id="attendee-role" error defaultValue="">
        <option value="">Select a role</option>
        <option value="usher">Usher</option>
      </Select>
    </FormField>,
  )

  const select = screen.getByRole('combobox', { name: /Role/ })
  const error = screen.getByText('Choose a role.')

  assert.match(select.className, /appearance-none/)
  assert.match(select.className, /border-\(--color-danger\)/)
  assert.match(select.className, /pr-9/)
  assert.equal(select.required, true)
  assert.equal(select.getAttribute('aria-invalid'), 'true')
  assert.equal(select.getAttribute('aria-describedby'), error.getAttribute('id'))
  assert.ok(select.parentElement.querySelector('[aria-hidden="true"] svg'))
})

test('Select forwards disabled state and dims the chevron', () => {
  const { container } = render(
    <FormField id="disabled-select" label="Role">
      <Select id="disabled-select" disabled defaultValue="usher">
        <option value="usher">Usher</option>
      </Select>
    </FormField>,
  )

  const select = screen.getByRole('combobox', { name: 'Role' })
  const chevron = container.querySelector('[aria-hidden="true"]')

  assert.equal(select.disabled, true)
  assert.ok(chevron)
  assert.match(chevron.className, /\bopacity-50\b/)
})

test('getSelectClassName shares the form-control grammar and cobalt borders', () => {
  const classes = getSelectClassName()

  assert.match(classes, /appearance-none/)
  assert.match(classes, /border-\(--color-border-control\)/)
  assert.match(classes, /hover:border-\(--color-cobalt-border\)/)
  assert.match(classes, /focus:border-\(--color-cobalt-border\)/)
  assert.doesNotMatch(classes, /--color-info/)

  assert.match(getSelectClassName({ error: true }), /hover:border-\(--color-danger\)/)
})

test('AuthLayout heading uses the fluid display font-size utility', () => {
  render(
    <MemoryRouter>
      <AuthLayout eyebrow="Access" title="Sign in" />
    </MemoryRouter>,
  )

  const heading = screen.getByRole('heading', { level: 1, name: 'Sign in' })
  assert.match(heading.className, /\btext-display-lg\b/)
  assert.doesNotMatch(heading.className, /text-\(--text-display-/)
})

test('NotFoundPage 404 numeral uses the fluid display utility and lime colour', () => {
  render(
    <MemoryRouter>
      <NotFoundPage />
    </MemoryRouter>,
  )

  const numeral = screen.getByText('404')
  assert.match(numeral.className, /\btext-display-lg\b/)
  assert.match(numeral.className, /text-\(--color-brand-lime\)/)
})

test('LandingPage heading uses the fluid display font-size utility', () => {
  render(
    <MemoryRouter>
      <LandingPage />
    </MemoryRouter>,
  )

  const heading = screen.getByRole('heading', { level: 1 })
  assert.match(heading.className, /\btext-display-lg\b/)
  assert.doesNotMatch(heading.className, /text-\(--text-display-/)
})
