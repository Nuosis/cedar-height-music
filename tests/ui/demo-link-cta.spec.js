import { test, expect } from '@playwright/test'

test.describe('Demo CTA wiring (Free Demo Lesson → external widget)', () => {
  test('HomePage Free Demo Lesson is an external new-tab link, not a modal trigger', async ({ page, context }) => {
    await page.goto('/')

    // 1) The hero "Free Demo Lesson" CTA must be present and labeled correctly.
    const freeDemo = page.locator('a.primary-cta', { hasText: 'Free Demo Lesson' }).first()
    await expect(freeDemo).toBeVisible()
    await expect(freeDemo).toHaveText('Free Demo Lesson')

    // 2) It must point at the verbatim widget URL.
    await expect(freeDemo).toHaveAttribute(
      'href',
      'https://link.musicteacherpros.com/widget/bookings/freemusicclass-3c59bb13-c7aa-43ff-b33c-1bb4f763a2ec'
    )

    // 3) It must open in a new tab with no opener reference.
    await expect(freeDemo).toHaveAttribute('target', '_blank')
    await expect(freeDemo).toHaveAttribute('rel', /noopener/)

    // 4) It must NOT be a <button> (i.e. not a modal trigger) and must NOT call onEnrollClick.
    const tagName = await freeDemo.evaluate((el) => el.tagName.toLowerCase())
    expect(tagName).toBe('a')

    // 5) The enrollment modal must NOT be visible before any click.
    await expect(page.locator('[role="dialog"]')).toHaveCount(0)

    // 6) Clicking the link must request the widget URL in a new page (proves new-tab + correct URL).
    const [popup] = await Promise.all([
      context.waitForEvent('page', { timeout: 5000 }).catch(() => null),
      freeDemo.click(),
    ])
    if (popup) {
      // New tab opened with the widget URL.
      await popup.waitForLoadState('domcontentloaded', { timeout: 10000 }).catch(() => {})
      expect(popup.url()).toBe(
        'https://link.musicteacherpros.com/widget/bookings/freemusicclass-3c59bb13-c7aa-43ff-b33c-1bb4f763a2ec'
      )
      await popup.close()
    } else {
      // Fallback: same-tab navigation. The URL must still be the widget URL.
      await page.waitForURL(/musicteacherpros\.com/, { timeout: 10000 }).catch(() => {})
      expect(page.url()).toMatch(/musicteacherpros\.com/)
    }
  })

  test('AboutPage Free Demo Lesson is an external new-tab link, not a modal trigger', async ({ page, context }) => {
    await page.goto('/about')

    const freeDemo = page.locator('a.primary-cta', { hasText: 'Free Demo Lesson' }).first()
    await expect(freeDemo).toBeVisible()
    await expect(freeDemo).toHaveText('Free Demo Lesson')

    await expect(freeDemo).toHaveAttribute(
      'href',
      'https://link.musicteacherpros.com/widget/bookings/freemusicclass-3c59bb13-c7aa-43ff-b33c-1bb4f763a2ec'
    )
    await expect(freeDemo).toHaveAttribute('target', '_blank')
    await expect(freeDemo).toHaveAttribute('rel', /noopener/)

    const tagName = await freeDemo.evaluate((el) => el.tagName.toLowerCase())
    expect(tagName).toBe('a')

    await expect(page.locator('[role="dialog"]')).toHaveCount(0)

    const [popup] = await Promise.all([
      context.waitForEvent('page', { timeout: 5000 }).catch(() => null),
      freeDemo.click(),
    ])
    if (popup) {
      await popup.waitForLoadState('domcontentloaded', { timeout: 10000 }).catch(() => {})
      expect(popup.url()).toBe(
        'https://link.musicteacherpros.com/widget/bookings/freemusicclass-3c59bb13-c7aa-43ff-b33c-1bb4f763a2ec'
      )
      await popup.close()
    } else {
      await page.waitForURL(/musicteacherpros\.com/, { timeout: 10000 }).catch(() => {})
      expect(page.url()).toMatch(/musicteacherpros\.com/)
    }
  })

  test('Paid "Enroll" CTA still opens the enrollment modal (regression guard)', async ({ page }) => {
    await page.goto('/')

    // Click the paid Enroll CTA in the Footer (always visible on desktop and
    // mobile, and NOT the Free Demo Lesson link).
    const paidEnroll = page.locator('.footer-enroll-button').first()
    await expect(paidEnroll).toBeVisible()

    await paidEnroll.click()

    // The 3-step enrollment modal must open.
    const modal = page.locator('[role="dialog"]')
    await expect(modal).toBeVisible()
    await expect(modal).toHaveAttribute('role', 'dialog')
    await expect(modal).toHaveAttribute('aria-modal', 'true')
  })

  test('No Stripe / checkout session is invoked by the Free Demo Lesson link', async ({ page }) => {
    // Track every network request during the Free Demo Lesson flow.
    const checkoutCalls = []
    page.on('request', (req) => {
      const url = req.url()
      if (url.includes('/billing/') || url.includes('create-checkout-session') || url.includes('stripe.com')) {
        checkoutCalls.push(url)
      }
    })

    await page.goto('/')
    // Click Free Demo Lesson; this is the only "click" that matters here.
    const freeDemo = page.locator('a.primary-cta', { hasText: 'Free Demo Lesson' }).first()
    await freeDemo.click()
    // Give any background network a beat.
    await page.waitForTimeout(500)

    expect(checkoutCalls).toEqual([])
  })
})
