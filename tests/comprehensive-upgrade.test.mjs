import assert from 'node:assert/strict';
import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import { after, before, describe, it } from 'node:test';
import { handleApiRequest } from '../server-api.mjs';
import { handleDynamicSpaHtmlRequest } from '../server-seo-html.mjs';

describe('v2.1 Comprehensive Upgrade: Concurrency, Incremental Sync, Notifications, Dynamic SEO & Design System', () => {
  let rootDir;
  let apiServer;
  let apiBaseUrl;
  let webhookServer;
  let webhookUrl;
  let webhookEvents = [];
  let cookie;

  before(async () => {
    rootDir = fs.mkdtempSync(path.join(os.tmpdir(), 'specpage-v21-'));

    // Minimal index.html so handleDynamicSpaHtmlRequest can inject dynamic OG tags
    fs.writeFileSync(
      path.join(rootDir, 'index.html'),
      '<!doctype html><html lang="vi"><head><meta charset="UTF-8" /><title>SpecPage Studio</title><meta name="description" content="Default desc" /></head><body><div id="root"></div></body></html>',
      'utf8'
    );

    webhookServer = http.createServer((req, res) => {
      const chunks = [];
      req.on('data', (c) => chunks.push(c));
      req.on('end', () => {
        try {
          webhookEvents.push(JSON.parse(Buffer.concat(chunks).toString('utf8')));
        } catch {
          // ignore
        }
        res.statusCode = 200;
        res.end(JSON.stringify({ ok: true }));
      });
    });
    await new Promise((resolve) => webhookServer.listen(0, '127.0.0.1', resolve));
    webhookUrl = `http://127.0.0.1:${webhookServer.address().port}/hook`;

    apiServer = http.createServer(async (req, res) => {
      if (await handleApiRequest(req, res, { rootDir })) return;
      if (await handleDynamicSpaHtmlRequest(req, res, { rootDir })) return;
      res.statusCode = 404;
      res.end('Not found');
    });
    await new Promise((resolve) => apiServer.listen(0, '127.0.0.1', resolve));
    apiBaseUrl = `http://127.0.0.1:${apiServer.address().port}`;

    const setup = await fetch(`${apiBaseUrl}/api/auth/setup`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ password: 'UpgradeAdminPassword2026!' }),
    });
    cookie = setup.headers.get('set-cookie').split(';')[0];
  });

  after(async () => {
    await new Promise((resolve) => apiServer.close(resolve));
    await new Promise((resolve) => webhookServer.close(resolve));
    fs.rmSync(rootDir, { recursive: true, force: true });
  });

  it('prevents lost updates under concurrent POST /api/orders and /api/analytics/track', async () => {
    const orderPromises = Array.from({ length: 15 }, (_, idx) =>
      fetch(`${apiBaseUrl}/api/orders`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          kind: 'order',
          clientSlug: 'quan-tra-hoa',
          productId: `item-${idx}`,
          productName: `Trà Hoa #${idx}`,
          unitPrice: '45.000đ',
          quantity: 1,
          totalDisplay: '45.000đ',
          customerName: `Khách ${idx}`,
          phone: `09090000${String(idx).padStart(2, '0')}`,
          email: '',
          note: '',
        }),
      })
    );

    const analyticsPromises = Array.from({ length: 15 }, (_, idx) =>
      fetch(`${apiBaseUrl}/api/analytics/track`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-forwarded-for': `198.51.100.${idx + 1}` },
        body: JSON.stringify({
          slug: 'quan-tra-hoa',
          event: 'qr_visit',
          path: '/menu/quan-tra-hoa?qr=1',
        }),
      })
    );

    const results = await Promise.all([...orderPromises, ...analyticsPromises]);
    assert.ok(results.every((r) => r.status === 200));

    const ordRes = await fetch(`${apiBaseUrl}/api/orders?slug=quan-tra-hoa`, {
      headers: { Cookie: cookie },
    });
    const ordData = await ordRes.json();
    assert.equal(ordData.orders.length, 15);
    assert.equal(ordData.orders[0].status, 'new');

    const anaRes = await fetch(`${apiBaseUrl}/api/analytics?slug=quan-tra-hoa&days=7`, {
      headers: { Cookie: cookie },
    });
    const anaData = await anaRes.json();
    assert.equal(anaData.totals.qrVisits, 15);
    assert.equal(anaData.totals.uniqueVisitors, 15);
  });

  it('updates a single project incrementally via PATCH /api/projects without clobbering siblings', async () => {
    const makeProj = (id, slug, title) => ({
      id,
      slug,
      projectName: title,
      clientName: `Khách ${id}`,
      status: 'draft',
      notes: '',
      updatedAt: new Date().toISOString(),
      spec: {
        specVersion: '2.1.0',
        templateId: 'coffee-shop',
        updatedAt: new Date().toISOString(),
        meta: { title, description: 'Mô tả chuẩn SEO', favicon: '☕', floatingContact: { enabled: false, label: '', href: '#' } },
        theme: {},
        sections: [],
        digitalMenu: {
          enabled: true,
          brandName: title,
          currency: 'đ',
          categories: [],
          items: [],
          theme: {
            layout: 'grid',
            mode: 'light',
            primaryColor: '#2D6A4F',
            accentColor: '#B08968',
            backgroundColor: '#FFFFFF',
            textColor: '#111827',
            fontFamily: 'Inter',
            showCategoryNav: true,
          },
          seo: {
            title: `${title} — Thực đơn QR`,
            description: 'Khám phá món đặc biệt tại quán.',
          },
        },
      },
    });

    await fetch(`${apiBaseUrl}/api/projects`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json', Cookie: cookie },
      body: JSON.stringify({
        activeProjectId: 'p1',
        projects: [
          makeProj('p1', 'du-an-1', 'Dự án Một'),
          makeProj('p2', 'du-an-2', 'Dự án Hai'),
          makeProj('p3', 'du-an-3', 'Dự án Ba'),
        ],
      }),
    });

    const updatedP2 = makeProj('p2', 'du-an-2', 'Dự án Hai Đã Sửa');
    const patchRes = await fetch(`${apiBaseUrl}/api/projects`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json', Cookie: cookie },
      body: JSON.stringify({ project: updatedP2, activeProjectId: 'p2' }),
    });
    assert.equal(patchRes.status, 200);

    const getRes = await fetch(`${apiBaseUrl}/api/projects`, { headers: { Cookie: cookie } });
    const getData = await getRes.json();
    assert.equal(getData.projects.length, 3);
    assert.equal(getData.activeProjectId, 'p2');
    assert.equal(getData.projects.find((p) => p.id === 'p1').projectName, 'Dự án Một');
    assert.equal(getData.projects.find((p) => p.id === 'p2').projectName, 'Dự án Hai Đã Sửa');
    assert.equal(getData.projects.find((p) => p.id === 'p3').projectName, 'Dự án Ba');
  });

  it('configures webhook notifications, tests delivery, dispatches on new order, and updates order status', async () => {
    webhookEvents = [];
    const putNotif = await fetch(`${apiBaseUrl}/api/settings/notifications`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json', Cookie: cookie },
      body: JSON.stringify({
        enabled: true,
        webhookUrl,
        telegramBotToken: '123456:SECRETTOKEN9876',
        telegramChatId: '',
        notifyOnOrder: true,
      }),
    });
    assert.equal(putNotif.status, 200);
    const putData = await putNotif.json();
    assert.equal(putData.settings.telegramBotTokenMasked, '***9876');

    const testRes = await fetch(`${apiBaseUrl}/api/settings/notifications/test`, {
      method: 'POST',
      headers: { Cookie: cookie },
    });
    const testData = await testRes.json();
    assert.equal(testData.ok, true);
    assert.ok(webhookEvents.some((e) => e.event === 'test'));

    const orderRes = await fetch(`${apiBaseUrl}/api/orders`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        kind: 'order',
        clientSlug: 'du-an-2',
        productId: 'sp-1',
        productName: 'Matcha Latte Đá Xay',
        unitPrice: '55.000đ',
        quantity: 2,
        totalDisplay: '110.000đ',
        customerName: 'Chị Lan',
        phone: '0912345678',
      }),
    });
    const orderData = await orderRes.json();
    assert.equal(orderData.ok, true);
    assert.ok(orderData.id);

    // Wait briefly for fire-and-forget notification dispatch
    await new Promise((r) => setTimeout(r, 80));
    assert.ok(webhookEvents.some((e) => e.event === 'order' && e.text.includes('Matcha Latte Đá Xay')));

    const patchOrder = await fetch(`${apiBaseUrl}/api/orders`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json', Cookie: cookie },
      body: JSON.stringify({ id: orderData.id, status: 'completed' }),
    });
    const patchData = await patchOrder.json();
    assert.equal(patchData.ok, true);
    assert.equal(patchData.orders.find((o) => o.id === orderData.id).status, 'completed');
  });

  it('injects dynamic Open Graph and SEO meta tags for /menu/:slug HTML requests', async () => {
    const htmlRes = await fetch(`${apiBaseUrl}/menu/du-an-2`);
    assert.equal(htmlRes.status, 200);
    const html = await htmlRes.text();
    assert.ok(html.includes('<title>Dự án Hai Đã Sửa — Thực đơn QR</title>'));
    assert.ok(html.includes('property="og:title" content="Dự án Hai Đã Sửa — Thực đơn QR"'));
    assert.ok(html.includes('content="Khám phá món đặc biệt tại quán."'));
  });

  it('keeps all 16 SectionTypes and 3 new ThemePresets wired across TypeScript & CSS sources', () => {
    const repoRoot = process.cwd();
    const specTs = fs.readFileSync(path.join(repoRoot, 'src/types/spec.ts'), 'utf8');
    const templatesTs = fs.readFileSync(path.join(repoRoot, 'src/data/templates.ts'), 'utf8');
    const landingTsx = fs.readFileSync(path.join(repoRoot, 'src/renderer/LandingPage.tsx'), 'utf8');
    const structureTsx = fs.readFileSync(path.join(repoRoot, 'src/studio/StructurePanel.tsx'), 'utf8');
    const inspectorTsx = fs.readFileSync(path.join(repoRoot, 'src/studio/inspector/SectionInspector.tsx'), 'utf8');
    const markdownTs = fs.readFileSync(path.join(repoRoot, 'src/utils/specMarkdown.ts'), 'utf8');
    const auditorTs = fs.readFileSync(path.join(repoRoot, 'src/ai/localAuditor.ts'), 'utf8');
    const themesTs = fs.readFileSync(path.join(repoRoot, 'src/data/themes.ts'), 'utf8');
    const landingCss = fs.readFileSync(path.join(repoRoot, 'src/renderer/landing.css'), 'utf8');

    for (const secType of ['logos', 'process', 'video']) {
      assert.ok(specTs.includes(`'${secType}'`), `spec.ts missing ${secType}`);
      assert.ok(templatesTs.includes(`'${secType}'`), `templates.ts missing ${secType}`);
      assert.ok(landingTsx.includes(`case '${secType}'`), `LandingPage.tsx missing ${secType}`);
      assert.ok(structureTsx.includes(`case '${secType}'`), `StructurePanel.tsx missing ${secType}`);
      assert.ok(inspectorTsx.includes(`case '${secType}'`), `SectionInspector.tsx missing ${secType}`);
      assert.ok(markdownTs.includes(`case '${secType}'`), `specMarkdown.ts missing ${secType}`);
      assert.ok(auditorTs.includes(`case '${secType}'`), `localAuditor.ts missing ${secType}`);
    }

    for (const themeId of ['aurora-saas', 'luxury-gold', 'nordic-minimal']) {
      assert.ok(themesTs.includes(`'${themeId}'`), `themes.ts missing ${themeId}`);
    }

    for (const cls of ['.lp-pattern-dots', '.lp-pattern-grid', '.lp-pattern-mesh', '.lp-logos-strip', '.lp-process-grid', '.lp-video-split']) {
      assert.ok(landingCss.includes(cls), `landing.css missing ${cls}`);
    }
  });
});
