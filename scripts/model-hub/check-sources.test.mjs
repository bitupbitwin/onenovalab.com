import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { mkdtemp, readFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import {
  normalizeHtml,
  hashText,
  snapshotSource,
  fetchSource,
  scanSources as scanSourcesWithDefaultDelay,
  generateReport,
  encodeStateBody,
  decodeStateBody,
  createGithubStore,
  persistScan,
  main,
  shanghaiDate,
} from "./check-sources.mjs";
import {
  parseProviders,
  buildWatchlist,
  loadWatchlist,
  convertHuggingFaceSource,
  PROVIDERS_FILE,
  EXTRA_SOURCES_FILE,
} from "./watchlist.mjs";

const originalFetch = globalThis.fetch;
before(() => {
  globalThis.fetch = () => {
    throw new Error("测试禁止真实联网，必须注入网络替身。");
  };
});
after(() => {
  globalThis.fetch = originalFetch;
});
const now = new Date("2026-09-30T17:30:00Z");
const html =
  "<main><h1>官方模型中心</h1><p>模型 Alpha 支持输入与输出；每百万 token 输入 $2 / 输出 $8，上下文 128000。</p></main>";
function source(name = "甲厂商", path = "models", kind = "html") {
  return { url: `https://official.example/${path}`, providers: [name], kind, label: "官方来源" };
}
function respond(body = html, status = 200) {
  return new Response(body, { status });
}
const offline = async () => respond();
function scanSources(sources, previous = null, options = {}) {
  return scanSourcesWithDefaultDelay(sources, previous, { confirmDelayMs: 0, ...options });
}

test("归一化去除脚本、样式、导航、页脚、时间和随机标识，保留型号、日期及价格", () => {
  const noisy = `${html}<script>const csrf='xxx';</script><style>body{}</style><nav>随机菜单</nav><footer>浏览量 123</footer>
    <!-- 缓存 --> <input name="csrf" value="abc"><span id="random-123"> </span>
    2026-09-30T08:09:10.123Z csrf_token=abcdef request_id=123abc
    123e4567-e89b-12d3-a456-426614174000`;
  assert.equal(normalizeHtml(noisy), normalizeHtml(html));
  assert.match(normalizeHtml(html), /输入 \$2 \/ 输出 \$8/);
  assert.match(normalizeHtml("<p>Alpha-3.5 发布于 2026-09-30，价格 0.8 元。</p>"), /Alpha-3.5 发布于 2026-09-30/);
});

test("哈希忽略空白、属性及动态模板，实体表示相同内容时稳定", () => {
  const first = '<main id="a"><h1>模型 A &amp; B</h1><p>输入 &#36;2 / 输出 $8</p></main>';
  const second = '<main id="b">\n<h1> 模型 A & B </h1>  <p class="x">输入 $2 / 输出 $8</p></main>';
  assert.equal(hashText(normalizeHtml(first)), hashText(normalizeHtml(second)));
  assert.notEqual(hashText(normalizeHtml(first)), hashText(normalizeHtml(first.replace("$8", "$9"))));
});

test("JSON 仅比较模型 id 与创建时间，忽略下载量、点赞数和返回顺序", () => {
  const s = source("甲厂商", "api", "hf-models");
  const first = [
    { id: "org/A", createdAt: "2026-09-29T00:00:00Z", downloads: 1 },
    { id: "org/B", createdAt: "2026-09-30T00:00:00Z" },
  ];
  const second = [
    { ...first[1], likes: 20 },
    { ...first[0], downloads: 1000 },
  ];
  assert.equal(snapshotSource(s, JSON.stringify(first)).hash, snapshotSource(s, JSON.stringify(second)).hash);
  assert.throws(() => snapshotSource(s, '{"error":"访问拒绝"}'), /列表/);
  assert.throws(() => snapshotSource(s, '[{"id":"org/A"}]'), /创建时间/);
});

test("支持 GitHub releases、tags、通用 JSON 和 RSS/Atom 的关键字段", () => {
  const releases = snapshotSource(
    source("甲厂商", "releases", "github-releases"),
    JSON.stringify([
      { tag_name: "v1", published_at: "2026-09-30", name: "发布", body: "新模型", assets: [{ downloads: 100 }] },
    ]),
  );
  assert.equal(releases.items[0].id, "v1");
  const tags = snapshotSource(source("甲厂商", "tags", "github-tags"), '[{"name":"v1","commit":{"sha":"abc"}}]');
  assert.equal(tags.items[0].sha, "abc");
  const custom = { ...source("甲厂商", "json", "json"), fields: ["id", "model.price"] };
  assert.equal(snapshotSource(custom, '[{"id":"a","model":{"price":2},"noise":3}]').items[0]["model.price"], 2);
  assert.throws(() => snapshotSource(custom, '[{"id":"a"}]'), /关键字段/);
  const rss =
    "<rss><channel><lastBuildDate>动态时间</lastBuildDate><item><guid>模型甲</guid><title><![CDATA[新模型 A & B]]></title><pubDate>2026-09-30</pubDate><description>新能力</description></item></channel></rss>";
  assert.equal(snapshotSource(source("甲厂商", "feed", "rss"), rss).items[0].id, "模型甲");
  assert.equal(
    snapshotSource(source("甲厂商", "feed", "rss"), rss).hash,
    snapshotSource(source("甲厂商", "feed", "rss"), rss.replace("动态时间", "另一个时间")).hash,
  );
  const atom =
    '<feed><entry><title>新模型</title><link href="https://official.example/new"/><updated>2026-09-30</updated></entry></feed>';
  assert.equal(snapshotSource(source("甲厂商", "feed", "rss"), atom).items[0].id, "https://official.example/new");
  assert.throws(() => snapshotSource(source("甲厂商", "feed", "rss"), html), /RSS/);
});

test("首次运行只建立基线，不发布报告；同样内容无变化", async () => {
  const sources = [source(), source("乙厂商", "price")];
  const first = await scanSources(sources, null, { fetchImpl: offline, now });
  assert.equal(first.baselines, 2);
  assert.equal(first.changed.length, 0);
  const calls = [];
  await persistScan(
    { publishReport: async () => calls.push("报告"), writeState: async () => calls.push("状态") },
    first,
    shanghaiDate(now),
  );
  assert.deepEqual(calls, ["状态"]);
  const second = await scanSources(sources, first.state, { fetchImpl: offline, now });
  assert.equal(second.unchanged, 2);
  assert.equal(second.baselines, 0);
});

test("结构化变化摘要列出新模型，移出最新列表不误称为删除", async () => {
  const s = source("甲厂商", "api", "hf-models");
  const previous = { version: 1, sources: { [s.url]: snapshotSource(s, '[{"id":"org/A","createdAt":"2026-09-29"}]') } };
  const scan = await scanSources([s], previous, {
    fetchImpl: async () => respond('[{"id":"org/B","createdAt":"2026-09-30"}]'),
  });
  assert.equal(scan.changed.length, 1);
  assert.match(scan.changed[0].summary, /新出现的条目：org\/B/);
  assert.match(scan.changed[0].summary, /不代表模型被删除/);
});

test("网页价格变化会报告简短差异", async () => {
  const s = source();
  const baseline = await scanSources([s], null, { fetchImpl: offline });
  const scan = await scanSources([s], baseline.state, { fetchImpl: async () => respond(html.replace("$8", "$9")) });
  assert.equal(scan.changed.length, 1);
  assert.match(scan.changed[0].summary, /9/);
});

test("失败不算变化，保留旧基线；新来源失败后首次恢复只建基线", async () => {
  const s = source();
  const previous = await scanSources([s], null, { fetchImpl: offline });
  const failed = await scanSources([s], previous.state, { fetchImpl: async () => respond("", 403) });
  assert.equal(failed.failed.length, 1);
  assert.equal(failed.changed.length, 0);
  assert.deepEqual(failed.state.sources[s.url], previous.state.sources[s.url]);
  const firstFail = await scanSources([s], null, { fetchImpl: async () => respond("", 403) });
  const recovered = await scanSources([s], firstFail.state, { fetchImpl: offline });
  assert.equal(recovered.baselines, 1);
  assert.equal(recovered.changed.length, 0);
});

test("只有来源失败超过一半才返回非零；恰好一半和单个失败均可完成", async () => {
  const sources = [source("甲", "1"), source("乙", "2"), source("丙", "3"), source("丁", "4")];
  for (const count of [1, 2, 3]) {
    const scan = await scanSources(sources, null, {
      fetchImpl: async (url) => (Number(new URL(url).pathname.slice(1)) <= count ? respond("", 403) : respond()),
    });
    assert.equal(scan.failed.length, count);
    assert.equal(scan.exitCode, count > 2 ? 1 : 0);
  }
});

test("最多四路并发，每个失败 URL 最多重试一次，带正常 User-Agent", async () => {
  let active = 0;
  let maximum = 0;
  const attempts = new Map();
  const sources = Array.from({ length: 9 }, (_, index) => source("甲", String(index)));
  const scan = await scanSources(sources, null, {
    fetchImpl: async (url, options) => {
      assert.match(options.headers["User-Agent"], /OneNovaLab/);
      assert.equal(options.signal instanceof AbortSignal, true);
      active++;
      maximum = Math.max(maximum, active);
      attempts.set(url, (attempts.get(url) ?? 0) + 1);
      await new Promise((done) => setTimeout(done, 5));
      active--;
      return respond("", 503);
    },
  });
  assert.equal(maximum, 4);
  assert.equal(scan.failed.length, 9);
  assert.deepEqual([...attempts.values()], Array(9).fill(2));
});

test("超时包含响应正文阶段，不会无限等待，预算耗尽也会保留旧状态", async () => {
  let attempts = 0;
  await assert.rejects(
    fetchSource(source(), {
      timeoutMs: 5,
      fetchImpl: async () => {
        attempts++;
        return { ok: true, text: () => new Promise(() => {}) };
      },
    }),
    /超时/,
  );
  assert.equal(attempts, 2);
  const s = source();
  const initial = await scanSources([s], null, { fetchImpl: offline });
  const budget = await scanSources([s], initial.state, {
    budgetMs: 0,
    fetchImpl: () => assert.fail("预算耗尽后不能发请求"),
  });
  assert.match(budget.failed[0].error, /预算耗尽/);
  assert.deepEqual(budget.state.sources[s.url], initial.state.sources[s.url]);
});

test("200 人机验证、空网页、无效 JSON 和缺失字段计为失败", async () => {
  for (const body of [
    "<html><script>动态应用</script></html>",
    "<h1>Just a moment</h1><p>Verify you are human before viewing official models.</p>",
  ]) {
    const scan = await scanSources([source()], null, { fetchImpl: async () => respond(body) });
    assert.equal(scan.failed.length, 1);
    assert.deepEqual(scan.state.sources, {});
  }
  await assert.rejects(
    fetchSource(source("甲", "api", "hf-models"), { fetchImpl: async () => respond("无法解析") }),
    /JSON/,
  );
});

test("新增来源及解析类型调整只建立基线，移出清单的旧状态被清理", async () => {
  const s = source();
  const previous = await scanSources([s, source("旧厂商", "old")], null, { fetchImpl: offline });
  const changedKind = { ...s, kind: "hf-models" };
  const next = await scanSources([changedKind], previous.state, { fetchImpl: async () => respond("[]") });
  assert.equal(next.baselines, 1);
  assert.equal(next.changed.length, 0);
  assert.equal(Object.keys(next.state.sources).length, 1);
});

test("报告按厂商归类，优先结构化信号，包含失败、北京时间与安全文本", async () => {
  const initial = await scanSources([source()], null, { fetchImpl: offline });
  const scan = {
    ...initial,
    changed: [
      { ...source("乙厂商", "page"), summary: "新文本 <script> @someone" },
      { ...source("甲厂商", "api", "hf-models"), summary: "新模型 org/B" },
    ],
    failed: [{ ...source("丙厂商", "fail"), error: "HTTP 403" }],
  };
  const report = generateReport(scan, shanghaiDate(now));
  assert.equal(report.title, "AI 模型中心：2 家厂商官方页面有变化（2026-10-01）");
  assert.match(report.body, /## 甲厂商/);
  assert.match(report.body, /结构化信号/);
  assert.match(report.body, /HTTP 403/);
  assert.match(report.body, /尚未确认模型或价格更新/);
  assert.ok(!report.body.includes("@someone"));
  assert.ok(!report.body.includes("<script>"));
  const updated = generateReport(
    { ...scan, changed: [{ ...source("丁厂商", "new"), summary: "新变化" }] },
    "2026-10-01",
    report.body,
  );
  assert.match(updated.title, /3 家厂商/);
  assert.match(updated.body, /org\/B/);
});

test("状态代码块可往返，压缩节选后仍保留完整哈希，拒绝坏状态", async () => {
  const scan = await scanSources([source()], null, { fetchImpl: offline, now });
  assert.deepEqual(decodeStateBody(encodeStateBody(scan.state)), scan.state);
  const many = { version: 1, sources: {} };
  for (let index = 0; index < 180; index++)
    many.sources[`https://official.example/${index}`] = {
      kind: "html",
      hash: hashText(String(index)),
      text: "内容".repeat(150),
    };
  const body = encodeStateBody(many);
  assert.ok(body.length <= 60_000);
  assert.equal(decodeStateBody(body).sources["https://official.example/0"].hash, hashText("0"));
  assert.throws(() => decodeStateBody("```json\n{}\n```"), /标记缺失/);
  await assert.rejects(
    scanSources([source()], { version: 1, sources: { bad: { hash: "错误" } } }, { fetchImpl: offline }),
    /状态/,
  );
});

test("报告失败不能前移基线；报告成功先发布再写状态，无变化不调用报告接口", async () => {
  const scan = await scanSources([source()], null, { fetchImpl: offline });
  scan.changed = [{ ...source(), summary: "新变化" }];
  let wrote = false;
  await assert.rejects(
    persistScan(
      {
        publishReport: async () => {
          throw new Error("写报告失败");
        },
        writeState: async () => {
          wrote = true;
        },
      },
      scan,
      "2026-10-01",
    ),
    /写报告失败/,
  );
  assert.equal(wrote, false);
  const order = [];
  await persistScan(
    { publishReport: async () => order.push("报告"), writeState: async () => order.push("状态") },
    scan,
    "2026-10-01",
  );
  assert.deepEqual(order, ["报告", "状态"]);
});

function githubMock(seed = []) {
  const issues = structuredClone(seed);
  const labels = new Set();
  const calls = [];
  let nextNumber = 200;
  return {
    issues,
    calls,
    fetchImpl: async (raw, options) => {
      const url = new URL(raw);
      const path = url.pathname.replace("/repos/owner/repo", "");
      const method = options.method;
      const payload = options.body ? JSON.parse(options.body) : null;
      calls.push({ path, method, payload, page: url.searchParams.get("page") });
      assert.equal(url.origin, "https://api.github.com");
      assert.equal(options.headers.Authorization, "Bearer 测试令牌");
      if (path.startsWith("/labels/") && method === "GET")
        return respond(JSON.stringify({ name: path.slice(8) }), labels.has(path.slice(8)) ? 200 : 404);
      if (path === "/labels" && method === "POST") {
        labels.add(payload.name);
        return respond(JSON.stringify(payload), 201);
      }
      if (path === "/issues" && method === "GET") {
        const matching = issues.filter((issue) => issue.labels.includes(url.searchParams.get("labels")));
        const page = Number(url.searchParams.get("page"));
        return respond(JSON.stringify(matching.slice((page - 1) * 100, page * 100)));
      }
      if (path === "/issues" && method === "POST") {
        const issue = { ...payload, number: nextNumber++, state: "open" };
        issues.push(issue);
        return respond(JSON.stringify(issue), 201);
      }
      if (/^\/issues\/\d+$/.test(path) && method === "PATCH") {
        const issue = issues.find((item) => item.number === Number(path.split("/").at(-1)));
        Object.assign(issue, payload);
        return respond(JSON.stringify(issue));
      }
      assert.fail(`未预期的 GitHub 模拟请求：${method} ${path}`);
    },
  };
}

test("GitHub 状态 Issue 首次创建一次并复用，关闭后重开；无变化仅更新状态", async () => {
  const mock = githubMock();
  const store = createGithubStore({ repository: "owner/repo", token: "测试令牌", fetchImpl: mock.fetchImpl });
  assert.equal(await store.readState(), null);
  const scan = await scanSources([source()], null, { fetchImpl: offline });
  await persistScan(store, scan, "2026-10-01");
  assert.equal(mock.issues.length, 1);
  assert.deepEqual(mock.issues[0].labels, ["model-hub-watch-state"]);
  mock.issues[0].state = "closed";
  assert.deepEqual(await store.readState(), scan.state);
  await persistScan(store, scan, "2026-10-01");
  assert.equal(mock.issues.length, 1);
  assert.equal(mock.issues[0].state, "open");
});

test("同一天报告更新已有 Issue 并累计，跨天创建新报告；报告查询忽略 PR", async () => {
  const mock = githubMock();
  const store = createGithubStore({ repository: "owner/repo", token: "测试令牌", fetchImpl: mock.fetchImpl });
  const initial = await scanSources([source()], null, { fetchImpl: offline });
  const scan = { ...initial, changed: [{ ...source(), summary: "新变化" }] };
  await store.publishReport(scan, "2026-10-01");
  const number = mock.issues[0].number;
  mock.issues[0].state = "closed";
  await store.publishReport({ ...scan, changed: [{ ...source("乙厂商", "new"), summary: "新模型 B" }] }, "2026-10-01");
  assert.equal(mock.issues.length, 1);
  assert.equal(mock.issues[0].number, number);
  assert.equal(mock.issues[0].state, "open");
  assert.match(mock.issues[0].title, /2 家厂商/);
  await store.publishReport(scan, "2026-10-02");
  assert.equal(mock.issues.length, 2);
});

test("Issue 查询有分页，忽略 PR，拒绝重复状态和坏状态以免丢失基线", async () => {
  const state = { version: 1, sources: {} };
  const prs = Array.from({ length: 100 }, (_, index) => ({
    number: index,
    pull_request: {},
    labels: ["model-hub-watch-state"],
  }));
  const saved = { number: 101, labels: ["model-hub-watch-state"], body: encodeStateBody(state) };
  const mock = githubMock([...prs, saved]);
  const store = createGithubStore({ repository: "owner/repo", token: "测试令牌", fetchImpl: mock.fetchImpl });
  assert.deepEqual(await store.readState(), state);
  assert.ok(mock.calls.some((call) => call.page === "2"));
  mock.issues.push({ ...saved, number: 102 });
  await assert.rejects(store.readState(), /多个状态/);
  const bad = githubMock([{ ...saved, body: "错误内容" }]);
  await assert.rejects(
    createGithubStore({ repository: "owner/repo", token: "测试令牌", fetchImpl: bad.fetchImpl }).readState(),
    /标记缺失/,
  );
});

test("令牌仅用于 GitHub 仓库 API，不发送到第三方来源", async () => {
  for (const url of [
    "https://api.github.com/repos/owner/repo/tags",
    "https://huggingface.co/api/models",
    "https://api.github.com.example/repos/owner/repo/tags",
  ]) {
    await fetchSource(
      { ...source("甲", "api", "hf-models"), url },
      {
        githubToken: "测试令牌",
        fetchImpl: async (_, options) => {
          assert.equal(
            options.headers.Authorization,
            url.startsWith("https://api.github.com/") ? "Bearer 测试令牌" : undefined,
          );
          return respond("[]");
        },
      },
    );
  }
});

test("dry-run 只使用临时文件和模拟来源，不读取或写入 Issue，二次运行可比较", async () => {
  const directory = await mkdtemp(join(tmpdir(), "model-watch-test-"));
  const stateFile = join(directory, "state.json");
  const logs = [];
  const dependencies = {
    sources: [source()],
    now,
    log: (line) => logs.push(line),
    fetchImpl: offline,
    confirmDelayMs: 0,
  };
  try {
    assert.equal(await main(["--dry-run", "--state-file", stateFile], dependencies), 0);
    assert.ok(JSON.parse(await readFile(stateFile, "utf8")).sources[source().url]);
    assert.ok(logs.some((line) => line.includes("不创建报告 Issue")));
    logs.length = 0;
    assert.equal(
      await main(["--dry-run", "--state-file", stateFile], {
        ...dependencies,
        fetchImpl: async () => respond(html.replace("$8", "$9")),
      }),
      0,
    );
    assert.ok(logs.some((line) => line.includes("1 家厂商官方页面有变化")));
    await assert.rejects(
      main(["--dry-run", "--state-file", join(process.cwd(), "state.json")], dependencies),
      /不能写入仓库/,
    );
    await assert.rejects(main(["--state-file", stateFile], dependencies), /仅能与/);
  } finally {
    await rm(directory, { recursive: true, force: true });
  }
});

test("解析只接受字面量，覆盖转义、注释、空价格清单，禁止执行代码", () => {
  const text = `export const MODEL_ENTRIES: readonly ModelEntry[] = [
    { provider: '厂商\\u7532', officialUrl: 'https://official.example', /* 注释 */ sources: [{url:'https://official.example/models', label:'模型'}], pricingSources: [], model: '型号\\'甲' },
  ]; export const DATA_AS_OF = '2026-09';`;
  const entries = parseProviders(text);
  assert.equal(entries[0].provider, "厂商甲");
  assert.equal(entries[0].model, "型号'甲");
  assert.equal(buildWatchlist(entries).length, 1);
  assert.throws(() => parseProviders(text.replace("'型号\\'甲'", "process.exit(1)")), /禁止执行/);
  assert.throws(() => parseProviders("export const MODEL_ENTRIES = [];"), /为空/);
});

test("长随机串去噪，同时保留价格、型号、日期、普通数字及短标识", () => {
  const tokens = [
    "fb64c7ea0788fa98060d8d4b30e4aace",
    "abcdef123456abcdef123456",
    "AbCdEf0123456789GhIjKlMnOpQrStUv",
    "aB2cD3eF4gH5iJ6kL7mN8oP9qR0sT1uV+/==",
    "aB2cD3eF4gH5iJ6kL7mN8oP9qR0sT1uV_-",
    "123456abcdefABCDEF1234567890",
  ];
  for (const token of tokens) assert.equal(normalizeHtml(`${html} ${token}`), normalizeHtml(html));
  const meaningful = [
    "输入 $0.75 / 输出 $3.75",
    "输入 12 元 / 输出 36 元",
    "2026-10-01",
    "128000",
    "1234567890123456789012345678901234567890",
    "Qwen3-Coder-Next-480B-A35B-Instruct-Experimental",
    "DeepSeek-V4.1-Flash-Experimental-Instruct",
    "Model-3-Long-Context-Experimental-2026",
    "abcdefghijklmnopqrstuvw",
    "AbCdEf0123456789GhIjKlMnOpQrStU",
    "abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMN",
  ];
  for (const token of meaningful) assert.ok(normalizeHtml(`${html} ${token}`).includes(token), `不应删除：${token}`);
});

test("HF 模型 API 仅比较 id、sha、lastModified，不比较统计信息，拒绝列表和错误对象", () => {
  const s = source("甲", "api", "hf-model");
  const data = {
    id: "org/Model",
    sha: "abc",
    lastModified: "2026-10-01T00:00:00Z",
    downloads: 10,
    likes: 5,
    cardData: { noise: 1 },
  };
  const first = snapshotSource(s, JSON.stringify(data));
  assert.deepEqual(first.items, [{ id: data.id, sha: data.sha, lastModified: data.lastModified }]);
  assert.equal(
    first.hash,
    snapshotSource(s, JSON.stringify({ ...data, downloads: 100, likes: 20, cardData: {} })).hash,
  );
  assert.notEqual(first.hash, snapshotSource(s, JSON.stringify({ ...data, sha: "def" })).hash);
  assert.notEqual(first.hash, snapshotSource(s, JSON.stringify({ ...data, lastModified: "2026-10-02" })).hash);
  assert.throws(() => snapshotSource(s, "[]"), /返回对象/);
  assert.throws(() => snapshotSource(s, '{"error":"找不到模型"}'), /模型 id/);
});

test("HF 列表在前 30 个中先按 idPattern 过滤，再取前 5 个，支持独立 flags", () => {
  const s = { ...source("甲", "api", "hf-models"), idPattern: "^google/gemma" };
  const data = Array.from({ length: 32 }, (_, index) => ({
    id: index < 20 ? `google/research-${index}` : `google/gemma-${index}`,
    createdAt: `2026-10-${String(index + 1).padStart(2, "0")}`,
  }));
  const snapshot = snapshotSource(s, JSON.stringify(data));
  assert.deepEqual(
    snapshot.items.map((item) => item.id),
    [20, 21, 22, 23, 24].map((index) => `google/gemma-${index}`),
  );
  assert.equal(
    snapshot.hash,
    snapshotSource(
      s,
      JSON.stringify(
        data.map((item, index) => (index < 20 ? { ...item, id: `google/other-${index}`, downloads: index } : item)),
      ),
    ).hash,
  );
  const nvidia = { ...s, idPattern: "nemotron|cosmos", flags: "i" };
  assert.equal(
    snapshotSource(
      nvidia,
      '[{"id":"nvidia/NeMoTron-3","createdAt":"2026-10-01"},{"id":"nvidia/Other","createdAt":"2026-10-01"}]',
    ).items.length,
    1,
  );
  assert.deepEqual(snapshotSource(s, "[]").items, []);
  assert.throws(() => snapshotSource({ ...s, idPattern: "(?i)gemma" }, "[]"), /flags/);
  assert.throws(() => snapshotSource({ ...s, flags: "g" }, "[]"), /flags/);
});

test("HF 网页自动转模型/组织 API；集合、数据集、Space 和非官方主机不误转", () => {
  const model = convertHuggingFaceSource({
    ...source(),
    url: "https://huggingface.co/moonshotai/Kimi-K3/?view=stats#card",
  });
  assert.equal(model.url, "https://huggingface.co/api/models/moonshotai/Kimi-K3");
  assert.equal(model.kind, "hf-model");
  const org = convertHuggingFaceSource({ ...source(), url: "https://huggingface.co/inclusionAI/" });
  assert.equal(org.url, "https://huggingface.co/api/models?author=inclusionAI&sort=createdAt&direction=-1&limit=5");
  assert.equal(org.kind, "hf-models");
  for (const path of [
    "collections/org/list",
    "datasets/org/data",
    "spaces/org/app",
    "docs/hub",
    "api/models/org/model",
  ]) {
    assert.equal(convertHuggingFaceSource({ ...source(), url: `https://huggingface.co/${path}` }).kind, "html");
  }
  assert.equal(convertHuggingFaceSource({ ...source(), url: "https://huggingface.co.example/org/model" }).kind, "html");
  assert.match(convertHuggingFaceSource({ ...org, idPattern: "Ling", flags: "i" }).url, /limit=30/);
});

test("默认不检测 officialUrl，允许补充清单显式添加；HF 转换后去重和两种地址排除", () => {
  const entries = [
    {
      provider: "甲",
      officialUrl: "https://official.example/chat",
      sources: [{ url: "https://huggingface.co/org/model" }, { url: "https://huggingface.co/org" }],
      pricingSources: [],
    },
  ];
  const api = {
    provider: "甲",
    kind: "hf-models",
    label: "官方组织",
    url: "https://huggingface.co/api/models?author=org&sort=createdAt&direction=-1&limit=5",
  };
  const list = buildWatchlist(entries, { version: 1, sources: [api], excludeUrls: [] });
  assert.equal(list.length, 2);
  assert.ok(!list.some((item) => item.url.includes("/chat")));
  const explicit = buildWatchlist(entries, {
    version: 1,
    sources: [{ provider: "甲", kind: "html", label: "显式检测官网", url: entries[0].officialUrl }],
    excludeUrls: [],
  });
  assert.equal(explicit.length, 3);
  for (const url of [entries[0].sources[0].url, "https://huggingface.co/api/models/org/model"]) {
    assert.equal(buildWatchlist(entries, { version: 1, sources: [], excludeUrls: [url] }).length, 1);
  }
  assert.throws(
    () => buildWatchlist(entries, { version: 1, sources: [{ ...api, idPattern: "(?i)model" }], excludeUrls: [] }),
    /flags/,
  );
});

test("确认默认等待 30 秒；两次新哈希相同且不同于基线才报告，旧哈希相同时不复抓", async () => {
  const s = source();
  const initial = await scanSources([s], null, { fetchImpl: offline });
  const waits = [];
  let calls = 0;
  const changed = await scanSourcesWithDefaultDelay([s], initial.state, {
    sleepImpl: async (ms) => waits.push(ms),
    fetchImpl: async () => {
      calls++;
      return respond(html.replace("$8", "$9"));
    },
  });
  assert.deepEqual(waits, [30_000]);
  assert.equal(calls, 2);
  assert.equal(changed.changed.length, 1);
  assert.notEqual(changed.state.sources[s.url].hash, initial.state.sources[s.url].hash);
  calls = 0;
  const same = await scanSources([s], initial.state, {
    sleepImpl: async () => assert.fail("无变化不能等待"),
    fetchImpl: async () => {
      calls++;
      return respond();
    },
  });
  assert.equal(calls, 1);
  assert.equal(same.unchanged, 1);
});

test("两次内容不同或二次回到基线均记为页面不稳定，保留基线且不发布变化报告", async () => {
  const s = source();
  const initial = await scanSources([s], null, { fetchImpl: offline });
  for (const second of [html.replace("$8", "$10"), html]) {
    let calls = 0;
    const scan = await scanSources([s], initial.state, {
      fetchImpl: async () => respond(calls++ === 0 ? html.replace("$8", "$9") : second),
    });
    assert.equal(scan.unstable.length, 1);
    assert.equal(scan.changed.length, 0);
    assert.equal(scan.failed.length, 0);
    assert.equal(scan.unchanged, 0);
    assert.equal(scan.exitCode, 0);
    // 基线内容不前移，只累计连续不稳定次数
    assert.deepEqual(scan.state.sources[s.url], { ...initial.state.sources[s.url], unstableCount: 1 });
    const writes = [];
    await persistScan(
      { publishReport: async () => assert.fail("仅不稳定不能发布报告"), writeState: async () => writes.push("状态") },
      scan,
      "2026-10-01",
    );
    assert.deepEqual(writes, ["状态"]);
    const report = generateReport(
      { ...scan, changed: [{ ...source("乙", "changed"), summary: "稳定变化" }] },
      "2026-10-01",
    );
    assert.match(report.body, /## 本次页面不稳定/);
    assert.match(report.body, /两次内容不一致/);
    assert.match(report.title, /1 家厂商/);
  }
});

test("连续 2 次不稳定即发布报告请人工核对；恢复稳定清零，抓取失败保留计数", async () => {
  const s = source();
  const initial = await scanSources([s], null, { fetchImpl: offline });
  const flapping = () => {
    let calls = 0;
    return async () => respond(calls++ % 2 === 0 ? html.replace("$8", "$9") : html.replace("$8", "$10"));
  };
  const first = await scanSources([s], initial.state, { fetchImpl: flapping() });
  assert.equal(first.unstable[0].unstableCount, 1);
  assert.equal(first.persistentUnstable.length, 0);

  const second = await scanSources([s], first.state, { fetchImpl: flapping() });
  assert.equal(second.unstable[0].unstableCount, 2);
  assert.equal(second.persistentUnstable.length, 1);
  assert.equal(second.state.sources[s.url].hash, initial.state.sources[s.url].hash);
  const calls = [];
  await persistScan(
    { publishReport: async () => calls.push("报告"), writeState: async () => calls.push("状态") },
    second,
    "2026-10-01",
  );
  assert.deepEqual(calls, ["报告", "状态"]);
  const report = generateReport(second, "2026-10-01");
  assert.match(report.title, /1 个官方来源持续不稳定，需人工核对/);
  assert.match(report.body, /## 持续不稳定，需人工核对/);
  assert.match(report.body, /连续 2 次/);

  // 有变化时标题同时提示需人工核对的来源
  const mixed = generateReport({ ...second, changed: [{ ...source("乙", "changed"), summary: "稳定变化" }] }, "2026-10-01");
  assert.match(mixed.title, /1 家厂商官方页面有变化，另有 1 个来源需人工核对/);

  // 抓取失败：保留计数
  const failed = await scanSources([s], second.state, { fetchImpl: async () => respond("", 500) });
  assert.equal(failed.state.sources[s.url].unstableCount, 2);
  // 恢复为与基线一致：清零
  const stable = await scanSources([s], failed.state, { fetchImpl: offline });
  assert.equal(stable.unchanged, 1);
  assert.equal(stable.state.sources[s.url].unstableCount, undefined);
});

test("A/B 页面：每个版本最多报告一次，回到已知版本不算变化也不复抓", async () => {
  const s = source();
  const v1 = html;
  const v2 = html.replace("模型 Alpha", "模型 Alpha 新标签");
  const v3 = html.replace("$8", "$12");
  const initial = await scanSources([s], null, { fetchImpl: async () => respond(v1) });
  const toV2 = await scanSources([s], initial.state, { fetchImpl: async () => respond(v2) });
  assert.equal(toV2.changed.length, 1);
  assert.equal(toV2.state.sources[s.url].variants.length, 1);

  let calls = 0;
  const backToV1 = await scanSources([s], toV2.state, {
    fetchImpl: async () => {
      calls++;
      return respond(v1);
    },
  });
  assert.equal(backToV1.changed.length, 0);
  assert.equal(backToV1.unchanged, 1);
  assert.equal(calls, 1, "已知版本不需要二次确认");
  assert.equal(backToV1.state.sources[s.url].hash, toV2.state.sources[s.url].hash, "基线与版本记忆沿用");
  assert.deepEqual(backToV1.state.sources[s.url].variants, toV2.state.sources[s.url].variants);

  // 内容与基线一致时，版本记忆不能丢
  const same = await scanSources([s], backToV1.state, { fetchImpl: async () => respond(v2) });
  assert.deepEqual(same.state.sources[s.url].variants, toV2.state.sources[s.url].variants);

  // 真正的新版本仍然报告，并提示可能是 A/B
  const toV3 = await scanSources([s], same.state, { fetchImpl: async () => respond(v3) });
  assert.equal(toV3.changed.length, 1);
  assert.match(toV3.changed[0].summary, /可能是 A\/B 测试/);
  assert.equal(toV3.state.sources[s.url].variants.length, 2);
});

test("不稳定阶段见到的版本不记忆：灰度上线完成后仍报告变化", async () => {
  const s = source();
  const before = html;
  const after = html.replace("$8", "$6");
  const initial = await scanSources([s], null, { fetchImpl: async () => respond(before) });
  let calls = 0;
  const rollout = await scanSources([s], initial.state, {
    fetchImpl: async () => respond(calls++ === 0 ? after : before),
  });
  assert.equal(rollout.unstable.length, 1);
  assert.equal(rollout.state.sources[s.url].variants, undefined);
  const done = await scanSources([s], rollout.state, { fetchImpl: async () => respond(after) });
  assert.equal(done.changed.length, 1, "灰度完成后的新版本不能被漏报");
  assert.equal(done.state.sources[s.url].unstableCount, undefined);
});

test("版本记忆最多 8 个，格式错误的状态被拒绝", async () => {
  const s = source();
  let state = (await scanSources([s], null, { fetchImpl: async () => respond(html) })).state;
  for (let i = 0; i < 12; i++)
    state = (await scanSources([s], state, { fetchImpl: async () => respond(html.replace("$8", `$${20 + i}`)) })).state;
  assert.equal(state.sources[s.url].variants.length, 8);
  for (const bad of ["abc", ["xyz"], Array.from({ length: 9 }, () => "a".repeat(64))]) {
    const broken = structuredClone(state);
    broken.sources[s.url].variants = bad;
    await assert.rejects(scanSources([s], broken, { fetchImpl: offline }), /无效/);
  }
});

test("旧状态没有不稳定计数时照常使用，计数格式错误则拒绝", async () => {
  const s = source();
  const initial = await scanSources([s], null, { fetchImpl: offline });
  const legacy = structuredClone(initial.state);
  delete legacy.sources[s.url].unstableCount;
  const scan = await scanSources([s], legacy, { fetchImpl: offline });
  assert.equal(scan.baselines, 0);
  assert.equal(scan.unchanged, 1);
  for (const bad of [-1, 1.5, "2"]) {
    const broken = structuredClone(initial.state);
    broken.sources[s.url].unstableCount = bad;
    await assert.rejects(scanSources([s], broken, { fetchImpl: offline }), /无效/);
  }
});

test("对外抓取固定英文 Accept-Language，GitHub API 不带", async () => {
  for (const url of ["https://ai.google.dev/gemini-api/docs/pricing", "https://huggingface.co/api/models", "https://api.github.com/repos/owner/repo/tags"]) {
    await fetchSource(
      { ...source("甲", "x", url.includes("/docs/") ? "html" : "hf-models"), url },
      {
        fetchImpl: async (_, options) => {
          assert.equal(
            options.headers["Accept-Language"],
            url.startsWith("https://api.github.com/") ? undefined : "en-US,en;q=0.9",
          );
          return respond(url.includes("/docs/") ? html : "[]");
        },
      },
    );
  }
});

test("确认抓取失败保留旧基线；等待与确认请求都计入时间预算", async () => {
  const s = source();
  const initial = await scanSources([s], null, { fetchImpl: offline });
  let calls = 0;
  const failed = await scanSources([s], initial.state, {
    fetchImpl: async () => (calls++ === 0 ? respond(html.replace("$8", "$9")) : respond("", 403)),
  });
  assert.equal(calls, 3);
  assert.equal(failed.failed.length, 1);
  assert.deepEqual(failed.state.sources[s.url], initial.state.sources[s.url]);
  let elapsed = 0;
  calls = 0;
  const budget = await scanSources([s], initial.state, {
    budgetMs: 30_000,
    confirmDelayMs: 30_000,
    clock: () => elapsed,
    sleepImpl: async () => assert.fail("预算不足不能开始等待"),
    fetchImpl: async () => {
      calls++;
      elapsed += 1;
      return respond(html.replace("$8", "$9"));
    },
  });
  assert.equal(calls, 1);
  assert.match(budget.failed[0].error, /预算不足/);
  elapsed = 0;
  calls = 0;
  const afterWait = await scanSources([s], initial.state, {
    budgetMs: 35_000,
    confirmDelayMs: 30_000,
    clock: () => elapsed,
    sleepImpl: async (ms) => {
      elapsed += ms + 5_000;
    },
    fetchImpl: async () => {
      calls++;
      return respond(html.replace("$8", "$9"));
    },
  });
  assert.equal(calls, 1);
  assert.match(afterWait.failed[0].error, /预算耗尽/);
  assert.deepEqual(afterWait.state.sources[s.url], initial.state.sources[s.url]);
});

test("旧版状态及 idPattern 修改先重建基线，不制造配置变化报告", async () => {
  const s = source();
  const old = snapshotSource(s, html);
  delete old.policy;
  const upgraded = await scanSources(
    [s],
    { version: 1, sources: { [s.url]: old } },
    { fetchImpl: async () => respond(html.replace("$8", "$9")) },
  );
  assert.equal(upgraded.baselines, 1);
  assert.equal(upgraded.changed.length, 0);
  const hf = { ...source("甲", "api", "hf-models"), idPattern: "^org/A" };
  const initial = await scanSources([hf], null, {
    fetchImpl: async () => respond('[{"id":"org/A","createdAt":"2026-10-01"},{"id":"org/B","createdAt":"2026-10-01"}]'),
  });
  const configured = await scanSources([{ ...hf, idPattern: "^org/B" }], initial.state, {
    fetchImpl: async () => respond('[{"id":"org/B","createdAt":"2026-10-01"}]'),
  });
  assert.equal(configured.baselines, 1);
  assert.equal(configured.changed.length, 0);
});

test("清单完整覆盖当前厂商、去重、补充覆盖与排除，不修改数据文件", async () => {
  const sources = await loadWatchlist();
  const providerText = await readFile(PROVIDERS_FILE, "utf8");
  const expectedProviders = [...providerText.matchAll(/\bprovider:\s*'([^']+)'/g)].map((match) => match[1]).sort();
  assert.deepEqual([...new Set(sources.flatMap((s) => s.providers))].sort(), expectedProviders);
  assert.equal(new Set(sources.map((s) => s.url)).size, sources.length);
  const extra = JSON.parse(await readFile(EXTRA_SOURCES_FILE, "utf8"));
  for (const configured of extra.sources.filter((item) => !extra.excludeUrls.includes(item.url))) {
    assert.ok(sources.some((item) => item.url === configured.url && item.kind === configured.kind));
  }
  const entries = [
    {
      provider: "甲",
      officialUrl: "https://official.example",
      sources: [{ url: "https://official.example/api#模型" }],
      pricingSources: [{ url: "https://official.example/api" }],
    },
  ];
  const built = buildWatchlist(entries, {
    version: 1,
    sources: [{ provider: "甲", url: "https://official.example/api", label: "官方 API", kind: "hf-models" }],
    excludeUrls: ["https://official.example/"],
  });
  assert.equal(built.length, 1);
  assert.equal(built[0].kind, "hf-models");
  assert.throws(
    () =>
      buildWatchlist(entries, {
        version: 1,
        sources: [{ provider: "未知", url: "https://official.example/api", label: "来源", kind: "html" }],
        excludeUrls: [],
      }),
    /厂商/,
  );
});
