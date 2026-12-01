import assert from 'node:assert/strict';
import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import { after, before, describe, it } from 'node:test';
import { startSpecPageServer } from '../server.mjs';
import { handleApiRequest } from '../server-api.mjs';

describe('v2.2 Desktop Windows App, Multi-Provider AI Settings, AI Full Site Builder & 16 Industry Templates', () => {
  let rootDir;
  let apiServer;
  let apiBaseUrl;
  let cookie;

  before(async () => {
    rootDir = fs.mkdtempSync(path.join(os.tmpdir(), 'specpage-v22-'));
    apiServer = http.createServer(async (req, res) => {
      if (await handleApiRequest(req, res, { rootDir })) return;
      res.statusCode = 404;
      res.end('Not found');
    });
    await new Promise((resolve) => apiServer.listen(0, '127.0.0.1', resolve));
    apiBaseUrl = `http://127.0.0.1:${apiServer.address().port}`;

    const setup = await fetch(`${apiBaseUrl}/api/auth/setup`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ password: 'DesktopAdminPassword2026!' }),
    });
    cookie = setup.headers.get('set-cookie').split(';')[0];
  });

  after(async () => {
    await new Promise((resolve) => apiServer.close(resolve));
    fs.rmSync(rootDir, { recursive: true, force: true });
  });

  it('saves, masks, tests, and resolves in-app AI provider settings (Gemini/OpenAI/Ollama)', async () => {
    const mockOpenAi = http.createServer((req, res) => {
      if (req.url?.includes('/chat/completions')) {
        res.setHeader('Content-Type', 'application/json');
        res.end(
          JSON.stringify({
            choices: [
              {
                message: {
                  content: JSON.stringify({
                    reply: 'Kết nối Ollama Local OK!',
                    blueprint: {
                      recommendedTemplateId: 'clinic-spa',
                      recommendedPresetId: 'speckit-crisp',
                      meta: {
                        title: 'Nha Khoa Nụ Cười Việt — Chỉnh nha & Bọc sứ',
                        description: 'Nha khoa chuẩn Y khoa tại Quận 1 TP.HCM.',
                      },
                      hero: {
                        headline: 'Nụ cười rạng rỡ',
                        highlightText: 'an toàn chuẩn Y khoa',
                      },
                    },
                  }),
                },
              },
            ],
          })
        );
        return;
      }
      res.statusCode = 404;
      res.end();
    });
    await new Promise((resolve) => mockOpenAi.listen(0, '127.0.0.1', resolve));
    const mockUrl = `http://127.0.0.1:${mockOpenAi.address().port}/v1`;

    try {
      const putRes = await fetch(`${apiBaseUrl}/api/ai/settings`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json', Cookie: cookie },
        body: JSON.stringify({
          enabled: true,
          provider: 'openai',
          model: 'gpt-4o-mini',
          baseUrl: mockUrl,
          apiKey: 'sk-test-secret-key-9876',
        }),
      });
      assert.equal(putRes.status, 200);
      const putData = await putRes.json();
      assert.equal(putData.ok, true);
      assert.equal(putData.settings.apiKeyMasked, '***9876');
      assert.equal(putData.settings.hasApiKey, true);

      const statusRes = await fetch(`${apiBaseUrl}/api/ai/status`, {
        headers: { Cookie: cookie },
      });
      const statusData = await statusRes.json();
      assert.equal(statusData.configured, true);
      assert.equal(statusData.provider, 'openai');

      const testRes = await fetch(`${apiBaseUrl}/api/ai/test`, {
        method: 'POST',
        headers: { Cookie: cookie },
      });
      const testData = await testRes.json();
      assert.equal(testData.ok, true);
      assert.equal(testData.reply, 'Kết nối Ollama Local OK!');

      const genRes = await fetch(`${apiBaseUrl}/api/ai/generate`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Cookie: cookie },
        body: JSON.stringify({
          task: 'generate_full_site',
          input: 'Làm website cho Nha khoa Nụ Cười Việt tại Quận 1, hotline 0909111222',
        }),
      });
      assert.equal(genRes.status, 200);
      const genData = await genRes.json();
      assert.equal(genData.providerUsed, 'openai');
      assert.equal(genData.blueprint.recommendedTemplateId, 'clinic-spa');
      assert.ok(genData.blueprint.meta.title.includes('Nha Khoa Nụ Cười Việt'));
    } finally {
      await new Promise((resolve) => mockOpenAi.close(resolve));
    }
  });

  it('builds a full multi-industry website blueprint locally when no AI key is enabled', async () => {
    await fetch(`${apiBaseUrl}/api/ai/settings`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json', Cookie: cookie },
      body: JSON.stringify({ enabled: false, provider: 'env' }),
    });

    const res = await fetch(`${apiBaseUrl}/api/ai/generate`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: cookie },
      body: JSON.stringify({
        task: 'generate_full_site',
        input: 'The Emerald Bay\nDự án căn hộ cao cấp ven sông Quận 2, giá từ 4.5 tỷ, hotline 0908777666',
      }),
    });
    assert.equal(res.status, 200);
    const data = await res.json();
    assert.equal(data.ok, true);
    assert.equal(data.blueprint.recommendedTemplateId, 'real-estate');
    assert.equal(data.blueprint.contact.phone, '0908777666');
    assert.ok(data.blueprint.hero.headline.includes('The Emerald Bay'));
  });

  it('boots embedded desktop server via startSpecPageServer and serves Windows download zip', async () => {
    const started = await startSpecPageServer({
      port: 0,
      host: '127.0.0.1',
      rootDir,
      assetRootDir: process.cwd(),
    });
    try {
      const healthRes = await fetch(`http://127.0.0.1:${started.port}/api/health`);
      assert.equal(healthRes.status, 200);
      const health = await healthRes.json();
      assert.equal(health.ok, true);

      const zipRes = await fetch(
        `http://127.0.0.1:${started.port}/downloads/SpecPageStudio-Windows-PC.zip`
      );
      assert.equal(zipRes.status, 200);
      const buf = Buffer.from(await zipRes.arrayBuffer());
      assert.ok(buf.length > 1000);
      assert.equal(buf[0], 0x50); // 'P'
      assert.equal(buf[1], 0x4b); // 'K'
    } finally {
      await new Promise((resolve) => started.server.close(resolve));
    }
  });

  it('provides compiled Windows EXE, valid ICO icon, Electron config, and all 16 website templates', () => {
    const repoRoot = process.cwd();
    const exeBuf = fs.readFileSync(path.join(repoRoot, 'release/SpecPageStudio.exe'));
    assert.equal(exeBuf.subarray(0, 2).toString('ascii'), 'MZ');

    const icoBuf = fs.readFileSync(path.join(repoRoot, 'build/icon.ico'));
    assert.equal(icoBuf.readUInt16LE(0), 0);
    assert.equal(icoBuf.readUInt16LE(2), 1);

    assert.ok(fs.existsSync(path.join(repoRoot, 'electron/main.mjs')));
    assert.ok(fs.existsSync(path.join(repoRoot, 'electron-builder.yml')));

    const agencyTs = fs.readFileSync(path.join(repoRoot, 'src/data/agencyTemplates.ts'), 'utf8');
    const industryTs = fs.readFileSync(path.join(repoRoot, 'src/data/industryTemplates.ts'), 'utf8');
    const templatesTs = fs.readFileSync(path.join(repoRoot, 'src/data/templates.ts'), 'utf8');
    const combined = `${agencyTs}\n${industryTs}\n${templatesTs}`;

    for (const tplId of [
      'business',
      'restaurant',
      'coffee-shop',
      'milk-tea',
      'bakery',
      'service-business',
      'real-estate',
      'clinic-spa',
      'education-course',
      'ecommerce-fashion',
      'interior-arch',
      'event-conference',
      'personal-portfolio',
      'creator-store',
      'product-flagship',
      'speckit-tech',
    ]) {
      assert.ok(combined.includes(`'${tplId}'`), `Missing template ${tplId}`);
    }
  });
});
