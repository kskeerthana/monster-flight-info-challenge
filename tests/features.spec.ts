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
  let release!: () => void;
  const pending = new Promise<void>(resolve => { release = resolve; });
  await page.route('**/accounts:sendOobCode*', async route => {
    await pending;
    await route.fallback();
  });
  const request = page.waitForRequest('**/accounts:sendOobCode*');
  await page.getByText('Send reset link').click();
  expect((await request).postDataJSON()).toMatchObject({requestType:'PASSWORD_RESET', email});
  await expect(page.getByText('Sending…')).toBeDisabled();
  release();
  await expect(page.locator('form').getByRole('status')).toContainText('check your inbox');
  await page.getByText('Try another email').click();
  await expect(page.getByLabel('Email address')).toBeEditable();
  await page.getByText('Back to sign in').click();
  await expect(page.getByLabel('Email address')).toHaveValue(email);
});

test('updates flight prefixes and preserves leading zeros', async ({page}) => {
  await page.getByLabel('Email address').fill(email);
  await page.getByLabel('Password', {exact:true}).fill('test-password');
  await page.getByRole('button', {name:/Sign in/}).click();
  const number = page.getByLabel('Flight number');
  await number.fill('0012');
  const field = page.getByRole('combobox', {name:'Airline'});
  await field.fill('deLt');
  await expect(page.getByRole('option')).toHaveCount(2);
  await field.press('ArrowDown');
  await field.press('Enter');
  await expect(field).toHaveValue('Delta Air Lines');
  await expect(number).toHaveValue('DL0012');
  await page.getByRole('button', {name:'Browse all airlines'}).click();
  await page.getByRole('option', {name:'United Airlines'}).click();
  await expect(field).toHaveValue('United Airlines');
  await expect(number).toHaveValue('UA0012');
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
  await expect(page.locator('#launch')).toHaveText('Arrivio');
  await expect(page.getByRole('progressbar')).toBeVisible();
  await expect(page.locator('#launch .plane')).toHaveCSS('animation-name', 'glide');
  await page.emulateMedia({reducedMotion:'reduce'});
  await expect(page.locator('#launch .plane')).toHaveCSS('animation-name', 'none');
  resume();
  await expect(page.locator('#launch')).toHaveCount(0);
  await expect(page.getByRole('heading', {name:'Sign in'})).toBeVisible();
});

test('selects arrival time on mobile and submits exact local minutes', async ({page}) => {
  await page.setViewportSize({width: 375, height: 667});
  await page.getByLabel('Email address').fill(email);
  await page.getByLabel('Password', {exact:true}).fill('test-password');
  await page.getByRole('button', {name:/Sign in/}).click();
  const date = page.locator('#arrival-date');
  await date.click();
  await expect(page.locator('mat-calendar')).toBeVisible();
  await page.keyboard.press('Escape');
  await date.fill('02/01/2027');
  const time = page.locator('#arrival-time');
  await page.locator('mat-timepicker-toggle button').click();
  await page.getByRole('option', {name: /^3:15 PM$/i}).click();
  await expect(time).toHaveValue(/3:15\s*PM/i);
  await time.fill('3:37 PM');
  await time.press('Tab');
  await page.getByRole('combobox', {name:'Airline'}).fill('Delta');
  await page.getByLabel('Flight number').fill('004');
  const guests = page.getByLabel('Number of guests');
  await expect(page.getByLabel('Remove guest')).toBeDisabled();
  await page.getByLabel('Add guest').click();
  await page.getByLabel('Add guest').click();
  await page.getByLabel('Remove guest').click();
  await expect(guests).toHaveValue('2');
  let count = 0;
  let finish!: () => void;
  const pending = new Promise<void>(resolve => { finish = resolve; });
  await page.route('**/flightInfoChallenge', async route => {
    count++;
    await pending;
    await route.fulfill({body:'ok'});
  });
  const request = page.waitForRequest('**/flightInfoChallenge');
  await page.getByRole('button',{name:/Submit flight/}).click();
  const submission = await request;
  expect(submission.headers()['candidate']).toBe('Keerthana Srinivasan');
  expect(submission.headers()['token']).toBeTruthy();
  expect(submission.postDataJSON()).toMatchObject({arrivalTime:'15:37', arrivalDate:'2027-02-01', numOfGuests:2});
  await expect(page.getByText('Submitting…')).toBeDisabled();
  await page.locator('form').evaluate(form => (form as HTMLFormElement).requestSubmit());
  finish();
  await expect(page.locator('main').getByRole('status')).toContainText('Flight details received');
  expect(count).toBe(1);
  await page.getByText('Submit another flight').click();
  await expect(guests).toHaveValue('1');
});

test('toggles password visibility and remembers dark mode', async ({page}) => {
  await page.emulateMedia({colorScheme:'light'});
  await page.reload();
  const password = page.getByLabel('Password', {exact:true});
  await password.fill('test-only');
  await page.getByRole('button', {name:'Show password'}).click();
  await expect(password).toHaveAttribute('type','text');
  await page.getByRole('button', {name:'Hide password'}).click();
  await expect(password).toHaveAttribute('type','password');
  await page.getByLabel('Use dark mode').click();
  await page.reload();
  await expect(page.locator('html')).toHaveCSS('color-scheme','dark');
  await password.fill('test-only');
  await password.press('Tab');
  await expect(page.getByRole('button', {name:'Show password'})).toBeFocused();
  await page.keyboard.press('Space');
  await expect(password).toHaveAttribute('type','text');
  await expect(password).toHaveValue('test-only');
  await page.getByLabel('Use light mode').click();
  await expect(page.locator('html')).toHaveCSS('color-scheme','light');
});

test('offers recorded flight numbers and accepts a manual override', async ({page}) => {
  await page.getByLabel('Email address').fill(email);
  await page.getByLabel('Password', {exact:true}).fill('test-password');
  await page.getByRole('button', {name:/Sign in/}).click();
  const airline = page.getByRole('combobox', {name:'Airline'});
  const number = page.getByRole('combobox', {name:'Flight number'});
  await airline.fill('Delta');
  await page.getByRole('option', {name:'Delta Air Lines'}).click();
  await expect(number).toHaveValue('DL');
  await page.getByRole('button', {name:'Browse flights'}).click();
  await page.getByRole('option', {name:'DL10', exact:true}).click();
  await expect(number).toHaveValue('DL10');
  await number.fill('dl 104');
  await page.getByRole('option', {name:'DL1045', exact:true}).click();
  await airline.fill('JetBlue');
  await expect(number).toHaveValue('B61045');
  await number.fill('B69999');
  await number.press('Tab');
  await expect(number).toHaveValue('B69999');
});

test('mobile boarding pass scan waits for review and stops camera', async ({page}) => {
  await page.setViewportSize({width:390,height:844});
  await page.getByLabel('Email address').fill(email);
  await page.getByLabel('Password', {exact:true}).fill('test-password');
  await page.getByRole('button', {name:/Sign in/}).click();
  const number = page.getByLabel('Flight number');
  await number.fill('AA125');
  await page.evaluate(() => {
    const stream = document.createElement('canvas').captureStream();
    const track = stream.getVideoTracks()[0];
    Object.defineProperty(navigator,'mediaDevices',{value:{getUserMedia:async()=>stream}});
    HTMLVideoElement.prototype.play = async () => {};
    Object.assign(window, {
      cameraTrack:track,
      BarcodeDetector:class {
        static async getSupportedFormats() {return ['qr_code','pdf417','aztec','data_matrix'];}
        async detect() {
          return [{rawValue:'M1'+'SAMPLE/USER'.padEnd(20)+'EABC123 JFKSEADL 0042 123Y001A00001100'}];
        }
      }
    });
  });
  const autofill = page.locator('app-autofill');
  await expect(autofill.locator('input[type=file]:visible')).toHaveCount(0);
  await expect(autofill.getByRole('button')).toHaveCount(2);
  await page.getByText('Scan pass').click();
  const chooser = page.waitForEvent('filechooser');
  await autofill.getByRole('button', {name:/Capture ticket/}).click();
  await expect((await chooser).element().getAttribute('capture')).resolves.toBe('environment');
  await autofill.getByRole('button', {name:/Scan barcode/}).click();
  const choice = page.getByRole('button',{name:/Use Delta Air Lines DL42/});
  await expect(choice).toBeVisible();
  expect(await page.evaluate(() => Reflect.get(window,'cameraTrack').readyState)).toBe('ended');
  await expect(number).toHaveValue('AA125');
  await choice.click();
  await expect(number).toHaveValue('DL42');
  await expect(page.getByRole('status')).toContainText('arrival date and local arrival time');
  await expect(page.getByText(/Find scheduled arrival/)).toHaveCount(0);
  await expect(page.locator('#arrival-date')).toHaveValue('');
  await expect(page.getByRole('button',{name:/Submit flight/})).toBeEnabled();
});

test('offers Google and completes an email link automatically in the same browser', async ({page}) => {
  await expect(page.getByRole('button', {name:'Continue with Google'})).toBeEnabled();
  await page.getByText('Email me a sign-in link').click();
  await page.getByLabel('Email address').fill(email);
  const outgoing = page.waitForRequest('**/accounts:sendOobCode*');
  await page.getByText('Send sign-in link').click();
  expect((await outgoing).postDataJSON()).toMatchObject({
    requestType:'EMAIL_SIGNIN', email, canHandleCodeInApp:true, continueUrl:'http://localhost:4200/login'
  });
  await expect(page.locator('form').getByRole('status')).toContainText('Check your inbox');
  await page.route('**/accounts:signInWithEmailLink*', route => route.fulfill({
    json: {localId:'guest', email, idToken:'fake-token', refreshToken:'fake-refresh', expiresIn:'3600'}
  }));
  const incoming = page.waitForRequest('**/accounts:signInWithEmailLink*');
  await page.goto('/login?apiKey=test-key&mode=signIn&oobCode=test-code');
  expect((await incoming).postDataJSON()).toMatchObject({email, oobCode:'test-code'});
  await expect(page).toHaveURL(/\/flight$/);
  expect(await page.evaluate(() => localStorage.getItem('arrivio.pendingEmail'))).toBeNull();
});

test('confirms an email link manually without browser storage', async ({page}) => {
  await page.route('**/accounts:signInWithEmailLink*', route => route.fulfill({
    json: {localId:'guest', email, idToken:'fake-token', refreshToken:'fake-refresh', expiresIn:'3600'}
  }));
  await page.goto('/login?apiKey=test-key&mode=signIn&oobCode=test-code');
  await page.getByLabel('Email address').fill(email);
  const incoming = page.waitForRequest('**/accounts:signInWithEmailLink*');
  await page.getByText('Confirm email').click();
  expect((await incoming).postDataJSON()).toMatchObject({email, oobCode:'test-code'});
  await expect(page).toHaveURL(/\/flight$/);
});

test('discards a mismatched address and allows manual confirmation', async ({page}) => {
  await page.evaluate(() => localStorage.setItem('arrivio.pendingEmail', 'other@example.com'));
  await page.route('**/accounts:signInWithEmailLink*', route => route.fulfill({
    status:400, json:{error:{message:'INVALID_EMAIL'}}
  }));
  await page.goto('/login?apiKey=test-key&mode=signIn&oobCode=test-code');
  await expect(page.getByRole('alert')).toContainText('Automatic sign-in failed');
  await expect(page.getByLabel('Email address')).toHaveValue('');
  await expect(page.getByText('Confirm email')).toBeEnabled();
  expect(await page.evaluate(() => localStorage.getItem('arrivio.pendingEmail'))).toBeNull();
});

test('keeps the selected theme through sign-in, refresh and sign-out', async ({page}) => {
  await page.emulateMedia({colorScheme:'light'});
  await page.reload();
  await page.getByLabel('Use dark mode').click();
  const dark = await page.locator('main').evaluate(el => getComputedStyle(el).backgroundColor);
  await page.getByLabel('Email address').fill(email);
  await page.getByLabel('Password', {exact:true}).fill('test-only');
  await page.getByRole('button', {name:/Sign in/}).click();
  await expect(page).toHaveURL(/\/flight$/);
  await expect(page.locator('main.flight')).toHaveCSS('background-color', dark);
  await page.reload();
  await expect(page.locator('main.flight')).toHaveCSS('background-color', dark);
  await page.getByRole('button', {name:'Sign out'}).click();
  await expect(page.locator('main.login')).toHaveCSS('background-color', dark);
  await expect(page.getByLabel('Use light mode')).toBeVisible();
});

test('syncs the theme with another sign-in tab', async ({page, context}) => {
  await page.emulateMedia({colorScheme:'light'});
  await page.reload();
  const other = await context.newPage();
  await other.route('**/firebase.json', route => route.fulfill({
    json: { apiKey:'test-key', projectId:'demo-arrivio', appId:'demo-app' }
  }));
  await other.goto('/login');
  await expect(other.getByLabel('Use dark mode')).toBeVisible();
  await page.getByLabel('Use dark mode').click();
  await expect(other.getByLabel('Use light mode')).toBeVisible();
  await other.getByLabel('Use light mode').click();
  await expect(page.locator('html')).toHaveCSS('color-scheme','light');
});
