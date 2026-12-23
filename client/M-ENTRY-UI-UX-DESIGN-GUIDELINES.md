# M-Entry UI/UX Design and Frontend Implementation Guidelines

**Status:** Project-wide frontend design standard\
**Applies to:** Every AI agent, developer, and contributor making
changes to the M-Entry user interface\
**Product:** M-Entry, an event ticketing and management platform\
**Primary objective:** Build a distinctive, premium, accessible,
responsive product experience while preserving the application's
existing architecture and functionality.

------------------------------------------------------------------------

## 1. Mandatory instruction to every AI agent

Before changing, creating, refactoring, or styling any UI, you MUST:

1.  Read this document in full.
2.  Inspect the relevant existing pages, components, routes, styles, and
    user flows.
3.  Understand what the affected interface does and which behaviours
    must remain unchanged.
4.  Reuse the existing design tokens and shared components where
    appropriate.
5.  Explain any material design or architectural change before making it
    if it changes an established pattern or user workflow.
6.  Implement and verify the change across relevant screen sizes and
    interaction states.
7.  Report the files changed, behaviours preserved, accessibility
    considerations, and checks actually performed.

**This document is a standing project requirement, not optional
inspiration.** Do not ignore it because a task appears small or because
a prompt does not repeat the design requirements.

If an issue's scope is limited to architecture, routing, API
integration, or infrastructure, do not use that issue as permission to
redesign unrelated screens. Apply this standard whenever UI work is in
scope.

If an existing implementation conflicts with this guide, inspect the
reason before changing it. Preserve working behaviour and raise genuine
conflicts rather than silently breaking functionality.

## 2. Product understanding

M-Entry is an event ticketing and management platform intended to help
event organisers publish and manage events, sell or distribute tickets,
manage attendees, and validate tickets at event entrances.

The interface may serve different users and workflows, including:

-   Public visitors discovering events.
-   Attendees reviewing events, completing checkout, and accessing their
    tickets.
-   Organisers managing events, ticket categories, orders, and
    attendees.
-   Organisation owners managing organisation-level settings and
    permissions.
-   Managers carrying out operational event-management tasks.
-   Ushers or gate staff validating tickets at assigned events.

Only design pages and capabilities that exist in the repository or are
explicitly approved for the current issue. Do not invent routes,
features, business rules, payment states, statistics, testimonials,
certifications, or product claims to make a screen look complete.

### Product experience principles

The product should feel:

-   Trustworthy when handling tickets, payments, and attendee
    information.
-   Fast to understand, even for first-time users.
-   Clear under pressure, especially for check-in and event-day
    workflows.
-   Consistent across public, attendee, organiser, owner, manager, and
    usher experiences.
-   Visually distinctive without sacrificing usability.

The landing page can be expressive and editorial. Operational screens
must prioritise clarity, information hierarchy, and task completion.
They should still belong to the same visual identity.

## 3. Core visual identity

### 3.1 Primary colour palette

These colours are the foundation of the M-Entry identity. Use the exact
values through centralised design tokens rather than scattering
arbitrary hexadecimal values through components.

  -----------------------------------------------------------------------
  Token                   Hex                     Intended use
  ----------------------- ----------------------- -----------------------
  Midnight Black          `#030407`               Main page background
                                                  and major dark sections

  Electric Cobalt Blue    `#1558C9`               Secondary accent,
                                                  selected states,
                                                  geometric accents, and
                                                  restrained interactive
                                                  emphasis

  Acid Lime               `#D4FF24`               Primary calls to
                                                  action, active
                                                  indicators, key
                                                  highlights, and
                                                  important accents
  -----------------------------------------------------------------------

### 3.2 Supporting colours

  -----------------------------------------------------------------------
  Token                   Hex                     Intended use
  ----------------------- ----------------------- -----------------------
  Pure White              `#FFFFFF`               High-emphasis text and
                                                  selected surfaces

  Soft White              `#F4F4F5`               Main readable text on
                                                  dark backgrounds

  Charcoal Surface        `#111318`               Cards, panels, and
                                                  navigation surfaces

  Secondary Surface       `#181A20`               Nested or elevated dark
                                                  surfaces

  Muted Text              `#A1A1AA`               Supporting text and
                                                  secondary labels

  Subtle Border           `#292B31`               Dividers, outlines, and
                                                  low-emphasis boundaries
  -----------------------------------------------------------------------

### 3.3 Colour-use rules

-   The overall experience should be predominantly dark, using Midnight
    Black and charcoal surfaces as the visual foundation.
-   Use Acid Lime selectively for high-priority actions and emphasis. It
    should feel valuable because it is not everywhere.
-   Use Electric Cobalt Blue as a secondary accent, not as a competing
    primary colour.
-   Do not apply lime and cobalt to every component at the same time.
-   Avoid unnecessary gradients, glowing borders, excessive neon
    effects, and decorative colour noise.
-   Do not use colour alone to communicate success, failure, selection,
    or status. Pair it with text, icons, or another clear indicator.
-   Use neutral surfaces to create hierarchy. Not every section needs a
    coloured background or a card.
-   Use consistent semantic tokens for success, warning, danger, and
    informational states. These semantic states must remain
    distinguishable from the brand accents.
-   Never use Acid Lime text on white or other combinations with
    insufficient contrast.
-   Verify actual foreground/background contrast for text, icons,
    borders, and controls. Do not assume a brand colour is accessible in
    every context.

### 3.4 Suggested token structure

Adapt names to the existing styling system, but centralise the values in
one authoritative location.

``` css
:root {
  --color-brand-midnight: #030407;
  --color-brand-cobalt: #1558C9;
  --color-brand-lime: #D4FF24;

  --color-text-primary: #F4F4F5;
  --color-text-inverse: #030407;
  --color-text-muted: #A1A1AA;

  --color-surface-primary: #030407;
  --color-surface-card: #111318;
  --color-surface-raised: #181A20;
  --color-border-subtle: #292B31;
  --color-white: #FFFFFF;
}
```

This is a conceptual token example, not an instruction to create a
second token system. Extend the existing CSS/Tailwind setup rather than
duplicating it.

## 4. Typography system

Typography is a defining part of the M-Entry brand. Treat it as a core
design tool, not a final decorative choice.

### 4.1 Preferred font pairing

**Display font: Barlow Condensed**

-   Preferred weights: 800 ExtraBold and 900 Black.
-   Use for hero headlines, major section headings, promotional
    statements, and short high-impact labels.
-   Use uppercase strategically.
-   Large display text should be confident and expressive, with
    controlled line breaks.

**Interface and body font: Space Grotesk**

-   Preferred weights: 400 Regular, 500 Medium, 600 SemiBold, and 700
    Bold.
-   Use for navigation, paragraphs, forms, buttons, tables, dashboard
    content, labels, helper text, and general interface copy.

Anton or Archivo Black may be evaluated as alternatives for a specific
display treatment, but do not introduce additional font families without
a clear visual and technical reason. The default pairing remains Barlow
Condensed + Space Grotesk.

### 4.2 Typography rules

-   Use condensed display typography for short headlines, not long
    paragraphs or dense data.
-   Use Space Grotesk for sustained reading and functional interface
    content.
-   Establish a consistent type scale with responsive sizes, line
    heights, and weights.
-   Keep body text comfortably readable. Do not reduce font size merely
    to fit more content.
-   Use letter spacing deliberately. Avoid excessive tracking on long
    body copy.
-   Use lime to highlight selected words or short phrases, not entire
    paragraphs.
-   Do not make every heading uppercase. Create contrast between display
    headings and sentence-case interface content.
-   Align typography with the importance and purpose of the content.
-   Avoid using too many font weights or arbitrary sizes on one screen.

### 4.3 Font loading

-   Check the existing font-loading approach before adding another.
-   Prefer reliable, production-appropriate loading. Self-host approved
    font files when the project and licensing permit; otherwise use a
    controlled, documented font provider.
-   Load only the weights actually used.
-   Use appropriate fallbacks and `font-display: swap`.
-   Avoid blocking the initial render on unnecessary font files.
-   Do not silently substitute a different font because it is easier to
    load.

Example font-family tokens:

``` css
:root {
  --font-display: "Barlow Condensed", "Arial Narrow", sans-serif;
  --font-body: "Space Grotesk", system-ui, sans-serif;
}
```

## 5. Layout and composition

### 5.1 Overall direction

The visual language should combine:

-   Premium dark surfaces.
-   Bold editorial typography.
-   Strong contrast and deliberate whitespace.
-   Thin, subtle borders.
-   Carefully controlled corner radii.
-   Confident but restrained geometric accents.
-   Clear alignment and visual rhythm.
-   High-quality, relevant imagery where it adds meaning.

Avoid the appearance of a generic admin template. Do not make every
screen a collection of identical rounded cards.

### 5.2 Use layout according to the task

-   **Public landing and discovery pages:** expressive compositions,
    strong hero hierarchy, purposeful imagery, clear calls to action,
    and editorial section layouts.
-   **Authentication and onboarding:** focused layouts, low distraction,
    clear labels, helpful validation, and obvious next steps.
-   **Organiser dashboards:** information-dense but orderly layouts,
    clear navigation, meaningful metrics only when backed by real data,
    and fast access to frequent tasks.
-   **Event and ticket management:** clear forms, readable tables or
    lists, visible status, and predictable actions.
-   **Attendee ticket wallet:** ticket information must be easy to
    identify and retrieve. Preserve QR readability and the operational
    needs of entry staff.
-   **Usher/check-in interfaces:** prioritise speed, legibility, clear
    scan feedback, large touch targets, and resilience in real event
    conditions. Do not sacrifice operational clarity for decorative
    styling.
-   **Checkout and payment states:** communicate amounts, selected
    tickets, next steps, and payment status precisely. Never invent
    payment confirmation or imply a payment succeeded when it has not.

### 5.3 Spacing and surfaces

-   Establish a consistent spacing scale and use it throughout the
    application.
-   Use whitespace to separate meaningful groups and improve scanning.
-   Avoid unnecessary nested cards and containers.
-   Use borders to define structure, not to outline every element.
-   Use shadows sparingly and consistently.
-   Use corner radii consistently by component type.
-   Maintain alignment between headings, content, forms, and actions.

## 6. Brand elements and imagery

### 6.1 Geometric accents

Cobalt shapes, lime lines, and other geometric elements may be used to
support composition.

-   Keep decorative elements behind or beside content without
    obstructing it.
-   Use a small number of intentional accents.
-   Do not let decoration compete with the primary action or
    information.
-   Ensure decorative shapes do not cause overflow or cover controls on
    mobile.
-   Mark purely decorative elements as hidden from assistive technology.

### 6.2 Photography and illustration

Choose imagery that reflects M-Entry's actual product and audience:
events, live experiences, venues, audiences, ticketing, and event
operations.

-   Use high-quality, relevant imagery with a consistent visual
    treatment.
-   Monochrome photography with selective brand accents may be
    appropriate for editorial sections.
-   Do not use unrelated shopping/product imagery as if it represents
    M-Entry.
-   Do not use images to imply features or partnerships that do not
    exist.
-   Optimise image dimensions and formats. Provide meaningful
    alternative text for informative images.
-   Use empty or neutral states rather than fake imagery when suitable
    assets are unavailable.
-   Do not add decorative images solely to fill space.

### 6.3 Icons

-   Use one consistent icon family and consistent stroke/fill
    conventions.
-   Icons must have clear meaning and should support, not replace,
    accessible labels.
-   Avoid mixing unrelated icon styles.
-   Do not use emoji as production interface icons.
-   Decorative icons should be hidden from assistive technology;
    meaningful icons need an accessible name or adjacent text.

## 7. Component design standards

Build reusable components where they create genuine consistency. Follow
existing component conventions and avoid abstractions that make simple
UI harder to understand.

### 7.1 Buttons

Define clear variants, such as:

-   **Primary:** Acid Lime surface with Midnight Black text.
-   **Secondary:** dark or transparent surface with a restrained cobalt
    border/accent and readable text.
-   **Tertiary/ghost:** minimal surface for low-priority actions.
-   **Destructive:** a distinct semantic danger treatment, not the brand
    lime.

Button rules:

-   Use clear action labels that describe the outcome.
-   Provide hover, focus-visible, active, disabled, and loading states
    where relevant.
-   Prevent repeated submission when an operation is pending.
-   Do not make every button primary.
-   Maintain consistent height, padding, radius, and typography.
-   Use adequate touch targets, especially on mobile.
-   Preserve native button semantics.

### 7.2 Forms and inputs

-   Every input must have a visible, programmatically associated label.
-   Use helpful placeholder text only as an example, never as a
    replacement for a label.
-   Show validation errors near the relevant field and make them
    understandable.
-   Preserve entered values when validation fails where appropriate.
-   Provide visible focus states.
-   Distinguish disabled, read-only, invalid, and loading states.
-   Use appropriate input types and autocomplete attributes.
-   Do not rely on colour alone to indicate invalid fields.
-   Avoid unnecessarily long forms. Group related fields and explain
    consequential actions.

### 7.3 Cards, tables, lists, and data displays

-   Use cards only when grouping or separating content improves
    comprehension.
-   Avoid placing cards inside cards without a clear reason.
-   Keep data tables readable, with clear headings, alignment, and
    responsive behaviour.
-   Preserve sorting, filtering, pagination, selection, and row actions
    when redesigning existing tables.
-   Use clear empty, loading, error, and populated states.
-   Do not fabricate dashboard statistics, recent activity, orders, or
    attendee data.

### 7.4 Dialogs, menus, alerts, and notifications

-   Use dialogs only when an interruption or focused decision is
    necessary.
-   Make dismissal and confirmation behaviour clear.
-   Preserve keyboard focus and return focus appropriately.
-   Ensure menus work with keyboard and touch.
-   Distinguish success, warning, error, and informational feedback.
-   Do not hide critical feedback in transient notifications alone.
-   Confirm destructive or irreversible actions clearly.

### 7.5 States are part of the design

For every meaningful interactive component, consider:

-   Default.
-   Hover.
-   Keyboard focus.
-   Active/pressed.
-   Selected.
-   Disabled.
-   Loading.
-   Success.
-   Error.
-   Empty, where applicable.

Do not design only the ideal populated state.

## 8. Navigation and information architecture

-   Preserve existing route paths and navigation behaviour unless a
    route change is explicitly approved.
-   Do not invent navigation links or destinations.
-   Keep navigation labels understandable and consistent.
-   Make the current location or selected navigation item clear.
-   Support keyboard navigation.
-   Provide an appropriate mobile navigation pattern.
-   Do not expose controls or data to a role that should not have
    access.
-   Frontend visibility and route guards are usability measures, not
    security boundaries. Backend authorization remains authoritative.

## 9. Responsive design

Responsive design is required, not optional.

Verify the interface at representative widths for:

-   Small mobile.
-   Large mobile.
-   Tablet.
-   Laptop.
-   Wide desktop.

Use the project's established breakpoints unless there is a documented
reason to adjust them.

Check:

-   No unintended horizontal scrolling.
-   Navigation remains usable.
-   Headlines wrap naturally and do not overlap imagery.
-   Buttons remain easy to tap.
-   Forms fit the viewport and remain readable.
-   Tables and dense data have an intentional mobile treatment.
-   Dialogs fit smaller screens.
-   Images crop or reposition intentionally.
-   Important content is not hidden behind decorative elements.
-   Sticky elements do not cover content or controls.

Do not simply scale down the desktop layout. Change composition where
the smaller screen requires it.

## 10. Accessibility and motion

Accessibility is a quality requirement even when the visual direction is
bold.

-   Use semantic HTML and meaningful heading order.
-   Ensure all interactive controls work with a keyboard.
-   Provide visible `:focus-visible` states.
-   Associate form labels, descriptions, and errors programmatically.
-   Use sufficient contrast for text and meaningful interface elements.
-   Do not communicate status through colour alone.
-   Provide meaningful alt text for informative images.
-   Respect reduced-motion preferences.
-   Avoid unnecessary parallax, flashing, continuous animation, or
    motion that distracts from tasks.
-   Ensure animations do not delay essential interactions.
-   Use appropriate ARIA only when native HTML semantics are
    insufficient.

For contrast, target WCAG 2.2 AA: at least 4.5:1 for normal text and 3:1
for large text. Check relevant non-text UI contrast as well. Test the
actual foreground/background pair, including hover and disabled states;
do not assume brand colours automatically pass.

## 11. Interaction quality and UX writing

A premium interface is not only attractive; it helps people complete
tasks confidently.

-   Use concise, plain, consistent language.
-   Make the next action obvious.
-   Explain errors in terms users can act on.
-   Avoid vague labels such as "Submit" when a more specific action is
    possible.
-   Provide feedback after meaningful actions.
-   Preserve user input during recoverable errors.
-   Avoid surprising navigation or destructive actions.
-   Show progress for operations that take time.
-   Do not claim that a payment, ticket issuance, save, or scan
    succeeded until the application receives the appropriate result.
-   Keep critical event-day actions especially clear and fast.

## 12. Technical and architectural safeguards

This guide governs presentation and interaction quality. It does not
authorise an AI agent to rewrite the application.

Before changing UI code:

1.  Inspect the actual component and its callers.
2.  Identify props, state, context, hooks, events, and API dependencies.
3.  Identify form submission and validation behaviour.
4.  Identify loading, success, failure, and empty states.
5.  Identify role and permission assumptions.
6.  Identify route and navigation dependencies.
7.  Check existing tests and styling conventions.
8.  Reuse existing components and utilities where practical.

During implementation:

-   Preserve existing React architecture and language conventions.
-   Preserve API contracts, request/response handling, authentication,
    sessions, and business logic.
-   Preserve route paths and query/parameter behaviour.
-   Do not move business logic into presentational components without a
    reason.
-   Do not add a new UI library, state library, icon package, animation
    package, or CSS framework without approval and a clear need.
-   Do not duplicate design tokens or create competing styling systems.
-   Avoid broad refactors when a targeted change is sufficient.
-   Keep component responsibilities understandable.
-   Do not introduce placeholder pages or fake functionality to make a
    design look finished.

If a visual requirement appears to conflict with functionality,
accessibility, performance, or security, explain the trade-off and
propose a safe alternative. Do not silently sacrifice the latter.

## 13. Required workflow for every UI task

### Phase A: Understand

-   Read this guide.
-   Read the relevant GitHub issue and acceptance criteria.
-   Inspect the affected UI and its dependencies.
-   Identify the current behaviour and visual inconsistencies.
-   Check whether a shared component or token already exists.

### Phase B: Plan

Before a substantial UI change, state:

-   Which pages/components will change.
-   What existing behaviour must be preserved.
-   Which design tokens and shared components will be used.
-   How desktop and mobile layouts will differ.
-   Any accessibility or technical risks.
-   Any required new dependency and why it is justified.

For a small, local styling correction, a short plan is sufficient. Do
not create unnecessary ceremony for trivial changes.

### Phase C: Implement

-   Follow the established brand and typography system.
-   Prefer shared tokens and components.
-   Keep the change within the issue's scope.
-   Implement all relevant interaction states.
-   Preserve existing functionality.
-   Avoid fake data and unsupported claims.

### Phase D: Verify

Run the checks relevant to the change, which may include:

-   Existing lint command.
-   Production build.
-   Relevant unit/component/integration tests.
-   Browser verification of the affected flow.
-   Desktop and mobile viewport checks.
-   Keyboard-only interaction checks.
-   Contrast checks for new colour combinations.
-   Regression checks for existing actions and navigation.

Do not report a check as passed unless it was actually executed. If a
check cannot be performed, state that clearly.

### Phase E: Report

Every implementation report should include:

1.  Files changed and why.
2.  UI areas affected.
3.  Design tokens/components reused or added.
4.  Existing behaviours preserved.
5.  Responsive and accessibility checks performed.
6.  Commands/tests run and actual results.
7.  Known limitations or follow-up work.
8.  Confirmation that no unrelated issue scope was included.

Do not commit, push, merge, or deploy unless explicitly authorised by
the project owner.

## 14. Definition of done for UI work

A UI task is not complete merely because the page renders or the build
passes.

Before declaring completion, confirm that:

-   The result follows the M-Entry visual identity.
-   Typography uses the approved font pairing appropriately.
-   Colours come from the shared token system.
-   Layout and hierarchy suit the task.
-   Components have appropriate interaction states.
-   Existing routes, data flows, and user actions still work.
-   Relevant mobile and desktop layouts are usable.
-   Keyboard focus and accessible labels are present.
-   Contrast and readability have been considered.
-   Loading, empty, and error states are handled where applicable.
-   No unsupported content or fake product claims were introduced.
-   Relevant checks have been run and honestly reported.
-   The change stays within the assigned issue.

## 15. Design review checklist

Use this checklist during review:

-   [ ] Does this look and feel like M-Entry?
-   [ ] Is Midnight Black the dominant visual foundation where
    appropriate?
-   [ ] Are Cobalt Blue and Acid Lime used with restraint and purpose?
-   [ ] Are Barlow Condensed and Space Grotesk used in their intended
    roles?
-   [ ] Is the content hierarchy immediately understandable?
-   [ ] Does the composition avoid generic SaaS-template styling?
-   [ ] Are cards, borders, shadows, and radii consistent?
-   [ ] Are imagery and icons relevant to the actual product?
-   [ ] Are all actions and states clear?
-   [ ] Does the UI work at mobile, tablet, and desktop widths?
-   [ ] Is keyboard interaction supported?
-   [ ] Is text contrast sufficient?
-   [ ] Have existing workflows and backend interactions been preserved?
-   [ ] Were only files and behaviours relevant to the issue changed?

## 16. Reference direction

The approved visual reference supplied by the project owner establishes
the intended visual character:

-   A predominantly black, premium interface.
-   A restrained, thin-bordered navigation treatment.
-   A distinctive lime brand mark and primary CTA.
-   Oversized, condensed white headlines with selected lime words.
-   Monochrome editorial imagery.
-   Strong cobalt geometric shapes.
-   Large dark feature panels with asymmetric composition.
-   Minimal benefit/trust sections with simple lime icons.
-   Clear spacing and a deliberate balance between expressive branding
    and readable content.

Use the reference as a visual-language guide, not as a page template.
Adapt its composition to M-Entry's actual event ticketing and management
workflows. Do not copy unrelated shopping content or invent features.

------------------------------------------------------------------------

## Final principle

**BOLD TYPOGRAPHY. SOLID COLOURS. STRONG CONTRAST. CLEAN STRUCTURE.
PREMIUM EXPERIENCE.**

M-Entry should feel like one carefully designed product across every
part of the application. Visual quality must strengthen usability,
trust, and task completion. It must never come at the cost of working
functionality, accessibility, or maintainability.

**When in doubt: inspect first, preserve behaviour, use the shared
design system, and ask before making a major architectural or product
decision.**
