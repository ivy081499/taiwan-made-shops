// 全站基本功能巡檢（只瀏覽、不寫入資料）：首頁、店家、商品、搜尋、分頁、評論表單驗證、登入、建議店家、檢舉、靜態頁、404、後台擋未登入、頁首連結。
// 用法：node scripts/smoke-live.mjs [網址，預設 http://localhost:3000]。電腦版與手機寬度各跑一次。12/16 起交付前必跑。
import { chromium } from 'playwright';
const B = process.argv[2] || 'http://localhost:3000';
(async () => {
  const b = await chromium.launch({ channel: 'chrome', headless: true });
  const results = [];
  for (const vp of [{ name: 'PC', viewport: { width: 1280, height: 800 } }, { name: '手機', viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true }]) {
    const ctx = await b.newContext(vp); const p = await ctx.newPage();
    const errs = []; p.on('pageerror', e => errs.push('pageerror ' + e.message.slice(0, 120)));
    p.on('console', m => { if (m.type() === 'error' && !/favicon|Download the React DevTools/.test(m.text())) errs.push(m.text().slice(0, 140)); });
    const check = async (label, fn) => { const n = errs.length; try { await fn(); results.push([vp.name, label, errs.length > n ? 'ERR ' + errs.slice(n).join(' / ') : 'OK']); } catch (e) { results.push([vp.name, label, 'FAIL ' + e.message.split('\n')[0].slice(0, 160)]); } };
    const go = async (path) => { const r = await p.goto(B + path, { waitUntil: 'load' }); if (!r || r.status() >= 400) throw new Error('HTTP ' + (r && r.status())); };
    await check('首頁', async () => { await go('/'); await p.locator('h1').first().waitFor(); });
    await check('首頁→店家卡片→店家頁', async () => { await go('/'); await p.locator('main a[href^="/shops/"]').first().click(); await p.waitForURL(/\/shops\//); await p.locator('h1').waitFor(); });
    await check('店家頁有商品連結→商品頁', async () => { const a = p.locator('main a[href^="/products/"]').first(); await a.click(); await p.waitForURL(/\/products\//); await p.locator('h1').waitFor(); });
    await check('搜尋店家 毛巾', async () => { await go('/search?q=毛巾'); await p.getByText(/共 \d+ 家/).waitFor(); });
    await check('搜尋商品 砧板', async () => { await go('/search?type=products&q=砧板'); await p.getByText(/共 [\d,]+ 件|件以上/).first().waitFor(); });
    await check('搜尋分頁第2頁', async () => { await go('/search'); const n = p.getByRole('link', { name: /下一頁/ }); await n.click(); await p.waitForURL(/page=2/); await p.locator('main a[href^="/shops/"]').first().waitFor(); });
    await check('搜尋沒結果', async () => { await go('/search?q=zzzzqqqq不存在'); await p.getByRole('link', { name: '清除全部篩選' }).waitFor(); });
    await check('寫評論頁：空白送出顯示錯誤（不寫入）', async () => { await go('/reviews/new'); await p.locator('form button[type="submit"]').click(); await p.locator('[aria-invalid="true"], [role="alert"]').first().waitFor({ timeout: 8000 }); });
    await check('登入頁兩個按鈕', async () => { await go('/login'); await p.getByRole('button', { name: /Google/ }).waitFor(); await p.getByRole('button', { name: /LINE/ }).waitFor(); });
    await check('建議店家（未登入導去登入）', async () => { await go('/shops/new'); await p.waitForURL(/login/); });
    await check('檢舉頁', async () => { await go('/report'); await p.locator('h1').waitFor(); });
    for (const path of ['/about', '/terms', '/privacy']) await check(path, async () => { await go(path); await p.locator('h1').waitFor(); });
    await check('不存在的頁面回 404', async () => { const r = await p.goto(B + '/shops/no-such-shop-xyz'); if (r.status() !== 404) throw new Error('status ' + r.status()); });
    await check('後台未登入擋下', async () => { await p.goto(B + '/admin'); if (!/login/.test(p.url()) && (await p.title()).indexOf('404') < 0 && !(await p.getByText(/404|找不到/).count())) throw new Error('沒擋 ' + p.url()); });
    await check('頁首導覽連結都能開', async () => { await go('/'); if (vp.isMobile) { const m = p.getByRole('button', { name: /選單|menu/i }); if (await m.count()) await m.first().click(); } const hrefs = await p.locator('header a[href^="/"]').evaluateAll(as => [...new Set(as.map(a => a.getAttribute('href')))]); for (const h of hrefs) { const r = await p.goto(B + h); if (r.status() >= 400 && !h.startsWith('/admin')) throw new Error(h + ' ' + r.status()); } });
    await ctx.close();
  }
  for (const r of results) console.log(r.join(' | '));
  const pass = results.filter(r => r[2] === 'OK' || (r[1].includes('404') && r[2].includes('404'))).length; process.exitCode = pass === results.length ? 0 : 1;
  console.log('OK', results.filter(r => r[2] === 'OK' || (r[1].includes('404') && r[2].includes('404'))).length, '/', results.length);
  await b.close();
})();
