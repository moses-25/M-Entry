/**
 * Design-token unit tests — fluid display typography
 *
 * These tests read the production CSS declarations from
 * client/src/index.css, parse their clamp() values mathematically,
 * and verify that the documented interpolation is correct.
 *
 *   1. The preferred value equals the minimum within 0.001 rem at 320 px
 *      (the lower anchor — no dead-zone at the smallest mobile width).
 *   2. The preferred value equals the maximum within 0.001 rem at the
 *      documented upper viewport.
 *   3. The preferred value never falls below the minimum at any tested
 *      viewport in the scaling range.
 *   4. The clamp() output is monotonically non-decreasing across the range.
 *   5. The output is capped at max beyond the upper anchor viewport.
 *   6. Computed pixel sizes match the inline documentation table (±0.15 px).
 *   7. Every --text-display-* token in the CSS is represented in the test.
 *
 * Tolerance note — anchor checks use 0.001 rem (0.016 px):
 *   The vw coefficients and intercepts are truncated to 6 significant figures
 *   because CSS does not support repeating decimals (e.g. 5/24 vw). The
 *   resulting IEEE 754 residual is < 5 × 10⁻⁶ rem (< 0.0001 px), which is
 *   invisible. A tolerance of 0.001 rem is tight enough to catch any real
 *   regression (the original 4-decimal bug was ~0.002 rem off) while
 *   passing the irreducible float residual.
 */

import { describe, it } from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import { compile } from '@tailwindcss/node'

// ---------------------------------------------------------------------------
// Read and parse the production CSS declarations
// ---------------------------------------------------------------------------

const cssPath = new URL('./index.css', import.meta.url)
const cssContent = fs.readFileSync(cssPath, 'utf-8')

// Extract --text-display-sm, --text-display-md, --text-display-lg
// Pattern: --text-display-(sm|md|lg): clamp(min rem, calc(intercept rem + vw coeff vw), max rem)
// Capture groups:
//   1 = size suffix (sm|md|lg)
//   2 = first rem value = clamp min
//   3 = rem value inside calc() after + = intercept
//   4 = vw coefficient (divide by 16 for test's rem-space)
//   5 = third rem value = clamp max
const DECLARATION_REGEX =
  /--text-display-(sm|md|lg)\s*:\s*clamp\s*\(\s*([\d.]+)rem\s*,\s*calc\s*\(\s*([\d.]+)rem\s*\+\s*([\d.]+)vw\s*\)\s*,\s*([\d.]+)rem\s*\)/g

const TOKENS = {}
let match
let parsedKeys = new Set()

while ((match = DECLARATION_REGEX.exec(cssContent)) !== null) {
  const size = match[1]
  // Duplicate detection: fail if this key was already parsed
  const key = 'display-' + size
  if (parsedKeys.has(key)) {
    assert.fail(
      'Duplicate --text-display-' +
        size +
        ' declaration found in CSS; each token must appear exactly once.',
    )
  }
  parsedKeys.add(key)

  const minRem = parseFloat(match[2])        // clamp minimum in rem
  const interceptRem = parseFloat(match[3])  // constant term in calc() in rem
  const vwCoeffRaw = parseFloat(match[4])    // raw vw coefficient
  const maxRem = parseFloat(match[5])        // clamp maximum in rem
  // The test framework evaluates coefficients in "rem space": vwCoeff_test =
  // vwCoeff_actual / 16, because (vwCoeff_actual * vp / 100) px = (vwCoeff_test *
  // vp / 100) rem + interceptRem rem.
  const vwCoeff = vwCoeffRaw / 16
  // Expected pixel sizes at key viewports, tested against the parsed production CSS.
  // Values are the verified computed sizes (±0.15 px) from the corrected formulas.
  const expectedPx = {
    'display-sm': { 320: 30, 768: 33.82, 1024: 36 },
    'display-md': { 320: 36, 768: 43.64, 1024: 48 },
    'display-lg': { 320: 40, 768: 54.93, 1024: 63.47, 1280: 72 },
  }
  const tokenExpected = expectedPx[key] || {}
  TOKENS[key] = {
    min: minRem,
    vwCoeff: vwCoeff,
    intercept: interceptRem,
    max: maxRem,
    minVp: 320,
    maxVp: size === 'lg' ? 1280 : 1024,
    expected: tokenExpected,
  }
}

// ---------------------------------------------------------------------------
// Scan: discover all raw --text-display-* custom property names in the CSS.
// Note: CSS block comments /* ... */ are stripped first so that
// documentation references (e.g. /* --text-display-xyz */) are not
// mistaken for actual custom-property declarations.
// ---------------------------------------------------------------------------

// Remove CSS block comments /* ... */ so that stray --text-display references
// in documentation are not counted as declarations.
const cssNoComments = cssContent.replace(/\/\*[\s\S]*?\*\//g, '')

// Collect every --text-display-<word> custom property found in the file,
// regardless of whether it matches the clamp() regex. This lets us assert
// that no unexpected suffixes (e.g. --text-display-xl) are present.
const ALL_DISPLAY_PROPERTY_REGEX = /--text-display-([a-z]+)/g
const foundSuffixes = new Set()
let suffixMatch

while ((suffixMatch = ALL_DISPLAY_PROPERTY_REGEX.exec(cssNoComments)) !== null) {
  foundSuffixes.add(suffixMatch[1])
}

// Assert that exactly the three expected suffixes appear, and no others.
const EXPECTED_SUFFIXES = new Set(['sm', 'md', 'lg'])

;(function () {
  const unexpected = [...foundSuffixes].filter(
    (s) => !EXPECTED_SUFFIXES.has(s),
  )
  const missing = [...EXPECTED_SUFFIXES].filter(
    (s) => !foundSuffixes.has(s),
  )
  if (unexpected.length > 0 || missing.length > 0) {
    assert.fail(
      'CSS --text-display-* suffixes must be exactly ' +
        EXPECTED_SUFFIXES +
        '. ' +
        (unexpected.length > 0
          ? 'Found unexpected: ' + unexpected.join(', ')
          : '') +
        (missing.length > 0
          ? 'Missing: ' + missing.join(', ')
          : ''),
    )
  }
})()

// ---------------------------------------------------------------------------
// Test fixture: ensure exactly three --text-display-* declarations were found
// ---------------------------------------------------------------------------

describe('token presence', () => {
  it('exactly three --text-display-* tokens were parsed from CSS', () => {
    // The parser extracts exactly three tokens; duplicate detection above will
    // catch any extra declarations, and the Set below catches missing ones.
    const expectedKeys = new Set(['display-sm', 'display-md', 'display-lg'])
    const parsedKeys = Object.keys(TOKENS) // keys are already 'display-sm', etc.
    const parsedSet = new Set(parsedKeys)

    assert.ok(
      parsedSet.size === 3,
      'Expected exactly three --text-display-* tokens in the test, got ' +
        parsedSet.size,
    )

    expectedKeys.forEach((key) => {
      assert.ok(
        TOKENS[key] !== undefined,
        'Token ' + key + ' must be present after parsing CSS declarations',
      )
    })
  })

  it('no extra --text-display-* tokens beyond the expected three', () => {
    const expectedKeys = new Set(['display-sm', 'display-md', 'display-lg'])
    const parsedKeys = Object.keys(TOKENS) // keys are already 'display-sm', etc.
    const parsedSet = new Set(parsedKeys)

    assert.ok(
      parsedSet.size <= 3,
      'Expected at most three --text-display-* tokens in the test, got ' +
        parsedSet.size,
    )

    parsedSet.forEach((key) => {
      assert.ok(
        expectedKeys.has(key),
        'Unexpected --text-display-' + key + ' token found; only display-sm, display-md, display-lg are expected.',
      )
    })
  })
})

// ---------------------------------------------------------------------------
// Helper: evaluate clamp() at a given viewport width in pixels.
// Root font size is assumed to be 16 px throughout.
// ---------------------------------------------------------------------------

function evalClamp(minRem, vwCoeff, interceptRem, maxRem, viewportPx) {
  const preferred = (vwCoeff * viewportPx) / 100 + interceptRem
  return Math.min(maxRem, Math.max(minRem, preferred))
}

/** Convert rem to px at 16 px root. */
const rem2px = (rem) => rem * 16

// ---------------------------------------------------------------------------
// Token definitions — extracted from client/src/index.css @theme block
// ---------------------------------------------------------------------------

// Tokens populated above via regex extraction from production CSS.

// ---------------------------------------------------------------------------
// Tests
// ---------------------------------------------------------------------------

describe('fluid display typography tokens', () => {
  for (const [name, t] of Object.entries(TOKENS)) {
    describe(name, () => {
      it(`preferred value is within 0.001 rem of min at the lower anchor (320 px — no dead-zone)`, () => {
        const preferred = (t.vwCoeff * t.minVp) / 100 + t.intercept
        assert.ok(
          Math.abs(preferred - t.min) < 0.001,
          'preferred at ' + t.minVp + 'px (' + preferred.toFixed(6) + 'rem) should equal min ' + t.min + 'rem within 0.001 rem',
        )
      })

      it(`preferred value is within 0.001 rem of max at the upper anchor viewport`, () => {
        const preferred = (t.vwCoeff * t.maxVp) / 100 + t.intercept
        assert.ok(
          Math.abs(preferred - t.max) < 0.001,
          'preferred at ' + t.maxVp + 'px (' + preferred.toFixed(6) + 'rem) should equal max ' + t.max + 'rem within 0.001 rem',
        )
      })

      it('preferred value is never below min at any viewport in the scaling range (no dead-zone)', () => {
        for (let vp = t.minVp; vp <= t.maxVp; vp += 16) {
          const preferred = (t.vwCoeff * vp) / 100 + t.intercept
          assert.ok(
            preferred >= t.min - 0.001,
            'preferred at ' + vp + 'px (' + preferred.toFixed(6) + 'rem) fell below min ' + t.min + 'rem',
          )
        }
      })

      it('output is monotonically non-decreasing across the scaling range', () => {
        let prev = evalClamp(t.min, t.vwCoeff, t.intercept, t.max, t.minVp)
        for (let vp = t.minVp + 16; vp <= t.maxVp; vp += 16) {
          const current = evalClamp(t.min, t.vwCoeff, t.intercept, t.max, vp)
          assert.ok(
            current >= prev - 0.0001,
            'output decreased from ' + rem2px(prev).toFixed(1) + 'px to ' + rem2px(current).toFixed(1) + 'px between ' + (vp - 16) + 'px and ' + vp + 'px',
          )
          prev = current
        }
      })

      it('output is capped at max for viewports beyond the upper anchor', () => {
        const result = evalClamp(t.min, t.vwCoeff, t.intercept, t.max, t.maxVp + 200)
        assert.ok(
          Math.abs(result - t.max) < 0.001,
          'output at ' + (t.maxVp + 200) + 'px should be capped at max ' + t.max + 'rem, got ' + result,
        )
      })

      for (const [vpStr, expectedPx] of Object.entries(t.expected)) {
        const vp = Number(vpStr)
        it(`computed size at ${vp}px is approximately ${expectedPx}px (±0.15px)`, () => {
          const actual = rem2px(evalClamp(t.min, t.vwCoeff, t.intercept, t.max, vp))
          assert.ok(
            Math.abs(actual - expectedPx) < 0.15,
            'at ' + vp + 'px expected ~' + expectedPx + 'px, got ' + actual.toFixed(2) + 'px',
          )
        })
      }
    })
  }
})

// ---------------------------------------------------------------------------
// Focused validation: unexpected --text-display-* suffixes are rejected.
// Uses fixture CSS (not the production file) to demonstrate that a parser
// built only for sm|md|lg will still flag unknown suffixes.
// Comment stripping (/* ... */) is applied so that documentation references
// are not mistaken for declarations.
// ---------------------------------------------------------------------------

describe('unexpected display suffix rejection', () => {
  // Helper: strip CSS block comments from a CSS string so that
  // --text-display references in comments are not counted as declarations.
  const stripCssComments = (css) => css.replace(/\/\*[\s\S]*?\*\//g, '')

  it('--text-display-xl inside a comment is ignored', () => {
    const fixtureCss = `
      @theme {
        --text-display-sm: clamp(1rem, calc(0.5rem + 0.1vw), 2rem);
        --text-display-md: clamp(1.5rem, calc(0.75rem + 0.2vw), 2.5rem);
        --text-display-lg: clamp(2rem, calc(1rem + 0.5vw), 3rem);
        /* --text-display-xl: clamp(3rem, calc(1.5rem + 1vw), 4rem); */
      }
    `
    const cleaned = stripCssComments(fixtureCss)
    const FixtureDisplayPropertyRegex = /--text-display-([a-z]+)/g
    const foundSuffixes = new Set()
    let m
    while ((m = FixtureDisplayPropertyRegex.exec(cleaned)) !== null) {
      foundSuffixes.add(m[1])
    }
    const unexpected = [...foundSuffixes].filter(
      (s) => !new Set(['sm', 'md', 'lg']).has(s),
    )
    assert.ok(
      unexpected.length === 0,
      'Expected --text-display-xl inside a comment to be ignored. ' +
        'Found unexpected: ' + JSON.stringify([...foundSuffixes]),
    )
  })

  it('--text-display-xl as an actual declaration is rejected', () => {
    const fixtureCss = `
      @theme {
        --text-display-sm: clamp(1rem, calc(0.5rem + 0.1vw), 2rem);
        --text-display-md: clamp(1.5rem, calc(0.75rem + 0.2vw), 2.5rem);
        --text-display-lg: clamp(2rem, calc(1rem + 0.5vw), 3rem);
        --text-display-xl: clamp(3rem, calc(1.5rem + 1vw), 4rem);
      }
    `
    const cleaned = stripCssComments(fixtureCss)
    const FixtureDisplayPropertyRegex = /--text-display-([a-z]+)/g
    const foundSuffixes = new Set()
    let m
    while ((m = FixtureDisplayPropertyRegex.exec(cleaned)) !== null) {
      foundSuffixes.add(m[1])
    }
    const unexpected = [...foundSuffixes].filter(
      (s) => !new Set(['sm', 'md', 'lg']).has(s),
    )
    assert.ok(
      unexpected.length === 1 && unexpected[0] === 'xl',
      'Expected exactly --text-display-xl to be flagged as unexpected, got ' +
        JSON.stringify([...foundSuffixes]),
    )
  })

  it('only expected suffixes pass the production-CSS scan', () => {
    // The production CSS should have exactly sm, md, lg — verified by the
    // earlier scan in this file. Run a quick check here to keep the test
    // self-contained and fast.
    const EXPECTED_SUFFIXES = new Set(['sm', 'md', 'lg'])
    const foundSuffixes = new Set()
    const ProdDisplayPropertyRegex = /--text-display-([a-z]+)/g
    let m
    while ((m = ProdDisplayPropertyRegex.exec(cssContent)) !== null) {
      foundSuffixes.add(m[1])
    }
    const unexpected = [...foundSuffixes].filter(
      (s) => !EXPECTED_SUFFIXES.has(s),
    )
    assert.ok(
      unexpected.length === 0,
      'Production CSS should contain only expected suffixes. Found unexpected: ' +
        JSON.stringify([...unexpected]),
    )
  })
})

// ---------------------------------------------------------------------------
// Regression: fluid display utilities must emit font-size, not color.
//
// Tailwind v4 resolves an untyped `text-(--var)` to `color`, whereas
// `@theme --text-*` tokens generate `text-display-*` font-size utilities.
// Compile the production CSS with @tailwindcss/node (resolved alongside
// @tailwindcss/vite) and assert the generated declarations directly.
// ---------------------------------------------------------------------------

const DISPLAY_UTILITIES = ['text-display-sm', 'text-display-md', 'text-display-lg']
const BROKEN_UTILITY = 'text-(--text-display-lg)'

const tailwindCompiler = await compile(cssContent, {
  base: process.cwd(),
  onDependency: () => {},
})
const utilityCss = tailwindCompiler.build([
  ...DISPLAY_UTILITIES,
  BROKEN_UTILITY,
])

function getUtilityRuleBody(css, utility) {
  // Tailwind escapes parenthesis characters in generated CSS selectors.
  const selector = utility.replace(/([()])/g, '\\$1')
  const escaped = selector.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
  const match = css.match(new RegExp(`\\.${escaped}\\s*\\{([^}]*)\\}`))
  return match ? match[1].replace(/\s+/g, ' ').trim() : ''
}

describe('fluid display utility compilation', () => {
  for (const utility of DISPLAY_UTILITIES) {
    it(`${utility} compiles to font-size (not color)`, () => {
      const body = getUtilityRuleBody(utilityCss, utility)
      assert.equal(
        body,
        `font-size: var(--${utility});`,
        `${utility} must emit font-size from its @theme token`,
      )
    })
  }

  it('documents the Tailwind v4 hazard of untyped text-(--var)', () => {
    assert.equal(
      getUtilityRuleBody(utilityCss, BROKEN_UTILITY),
      'color: var(--text-display-lg);',
    )
  })

  it('no JSX source uses untyped text-(--text-display-*)', () => {
    const srcDir = new URL('./', import.meta.url).pathname
    const offenders = []

    function scan(dir) {
      for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
        const fullPath = path.join(dir, entry.name)
        if (entry.isDirectory()) {
          scan(fullPath)
        } else if (entry.name.endsWith('.jsx')) {
          const contents = fs.readFileSync(fullPath, 'utf8')
          if (/text-\(--text-display-/.test(contents)) {
            offenders.push(path.relative(srcDir, fullPath))
          }
        }
      }
    }

    scan(srcDir)
    assert.deepEqual(
      offenders,
      [],
      'Use text-display-sm/md/lg (font-size), not text-(--text-display-*) (color)',
    )
  })
})
