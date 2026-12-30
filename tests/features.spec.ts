import { test, expect } from '@playwright/test';

const email = 'guest@example.com';

test.beforeEach(async ({page}) => {
  await page.route('**/firebase.json', route => route.fulfill({
    json: { apiKey: 'test-key', projectId: 'demo-arrivio', appId: 'demo-app' }
  }));
  await page.route('https://identitytoolkit.googleapis.com/**', async route => {
    const url = route.request().url();
    const user = { localId: 'guest', email, emailVerified: true };
    if (url.includes('sendOobCode')) return route.fulfill({json: {email}});
    if (url.includes('accounts:lookup')) return route.fulfill({json: {users: [user]}});
    if (url.includes('signInWithPassword')) return route.fulfill({
      json: {...user, idToken: 'fake-token', refreshToken: 'fake-refresh', expiresIn: '3600'}
    });
    return route.abort();
  });
  await page.goto('/login');
});

test('requests a reset link without requiring a password', async ({page}) => {
  await page.getByText('Forgot password?').click();
  await page.getByText('Send reset link').click();
  await expect(page.getByRole('alert')).toContainText('valid email');
  await page.getByLabel('Email address').fill(email);
  const request = page.waitForRequest('**/accounts:sendOobCode*');
  await page.getByText('Send reset link').click();
  expect((await request).postDataJSON()).toMatchObject({requestType:'PASSWORD_RESET', email});
  await expect(page.getByRole('status')).toContainText('check your inbox');
  await page.getByText('Back to sign in').click();
  await expect(page.getByLabel('Email address')).toHaveValue(email);
});

test('filters and browses airlines without changing the flight number', async ({page}) => {
  await page.getByLabel('Email address').fill(email);
  await page.getByLabel('Password', {exact:true}).fill('test-password');
  await page.getByRole('button', {name:/Sign in/}).click();
  const number = page.getByLabel('Flight number');
  await number.fill('0012');
  const field = page.getByRole('combobox');
  await field.fill('deLt');
  await expect(page.getByRole('option')).toHaveCount(2);
  await field.press('ArrowDown');
  await field.press('Enter');
  await expect(field).toHaveValue('Delta Air Lines');
  await page.getByRole('button', {name:'Browse all airlines'}).click();
  await page.getByRole('option', {name:'United Airlines'}).click();
  await expect(field).toHaveValue('United Airlines');
  for (const [query, name] of [
    ['bree', 'Breeze Airways'], ['avelo', 'Avelo Airlines'], ['skyw', 'SkyWest Airlines'],
    ['united ex', 'United Express'], ['lanai', 'Lānaʻi Air'], ['cape', 'Cape Air']
  ]) {
    await field.fill(query);
    await page.getByRole('option', {name, exact: true}).click();
    await expect(field).toHaveValue(name);
  }
  await field.fill('My local airline');
  await field.press('Tab');
  await expect(field).toHaveValue('My local airline');
  await expect(number).toHaveValue('0012');
});

test('keeps the login background while restoring the session', async ({page}) => {
  const background = await page.locator('body').evaluate(body => getComputedStyle(body).backgroundImage);
  let resume!: () => void;
  const paused = new Promise<void>(resolve => { resume = resolve; });
  await page.route('**/firebase.json', async route => {
    await paused;
    await route.fallback();
  });
  await page.reload({waitUntil:'domcontentloaded'});
  await expect(page.locator('body')).toHaveCSS('background-image', background);
  await expect(page.locator('app-root')).toBeEmpty();
  resume();
  await expect(page.getByRole('heading', {name:'Sign in'})).toBeVisible();
});

test('selects arrival time on mobile and submits exact local minutes', async ({page}) => {
  await page.setViewportSize({width: 375, height: 667});
  await page.getByLabel('Email address').fill(email);
  await page.getByLabel('Password', {exact:true}).fill('test-password');
  await page.getByRole('button', {name:/Sign in/}).click();
  const time = page.locator('#time-picker');
  const click = (name: string) => page.getByRole('button', {name, exact:true}).click();
  await time.click();
  const panel = page.getByRole('dialog', {name:'Arrival time'});
  await expect(panel).toBeVisible();
  expect(await page.locator('dialog:modal').count()).toBe(0);
  await expect.poll(async () => {
    const box = await panel.boundingBox();
    const anchor = await time.boundingBox();
    return box && anchor && box.x >= 0 && box.x + box.width <= 375 &&
      (box.y >= anchor.y + anchor.height || box.y + box.height <= anchor.y);
  }).toBeTruthy();
  await page.keyboard.press('Escape');
  await expect(panel).toBeHidden();
  await time.click();
  await page.mouse.click(4, 4);
  await expect(panel).toBeHidden();
  await time.click();
  await click('Hour 12');
  await click('Minute 05');
  await click('AM');
  await click('Done');
  await expect(time).toContainText('12:05 AM');
  await time.click();
  await click('Hour 9');
  await click('Cancel');
  await expect(time).toContainText('12:05 AM');
  await time.click();
  await click('Hour 3');
  await click('PM');
  const minute = page.getByRole('textbox', {name:'Minute'});
  await minute.fill('67');
  await expect(page.getByText('Done')).toBeDisabled();
  await minute.fill('37');
  await click('Done');
  await expect(time).toContainText('3:37 PM');
  await page.getByRole('combobox').fill('Delta');
  await page.getByLabel('Flight number').fill('004');
  await page.getByLabel('Arrival date').fill('2027-02-01');
  await page.route('**/flightInfoChallenge', route => route.fulfill({body:'ok'}));
  const request = page.waitForRequest('**/flightInfoChallenge');
  await page.getByRole('button',{name:/Submit flight/}).click();
  expect((await request).postDataJSON().arrivalTime).toBe('15:37');
});
