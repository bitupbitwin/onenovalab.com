import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const html = readFileSync(
  new URL('../../../public/learn-modules/plate-trainer/index.html', import.meta.url),
  'utf8',
);
const scripts = [...html.matchAll(/<script[^>]*>([\s\S]*?)<\/script>/g)].map((match) => match[1]);

/** 执行实际发布的 HTML 脚本，通过文档事件答题，用隔离的存储和时钟验证交互。 */
function trainer() {
  const listeners = {};
  const records = new Map();
  const app = { innerHTML: '', querySelector: () => null };
  const explanation = { innerHTML: '' };
  const dialog = {
    open: false,
    addEventListener: () => {},
    querySelector: () => ({ focus: () => {} }),
    showModal() {
      this.open = true;
    },
    close() {
      this.open = false;
    },
  };
  const document = {
    activeElement: null,
    body: { classList: { add: () => {}, remove: () => {} } },
    getElementById: (id) => ({ app, explanation: dialog, 'exp-content': explanation })[id] || null,
    querySelectorAll: () => [],
    addEventListener: (event, listener) => {
      listeners[event] = listener;
    },
  };
  const context = {
    document,
    localStorage: {
      getItem: (key) => records.get(key) || null,
      setItem: (key, value) => records.set(key, value),
    },
    setTimeout,
    clearTimeout,
  };
  scripts.forEach((script) => runInNewContext(script, context));
  function click(action, value) {
    const target = {
      tagName: 'BUTTON',
      getAttribute: (name) => (name === 'data-a' ? action : value),
    };
    listeners.click({ target: { closest: () => target } });
  }
  function keyboard(key) {
    listeners.keydown({ key, target: { closest: () => null }, preventDefault: () => {} });
  }
  function start() {
    click('tab', 'quiz');
    click('qscope', 'pick');
    click('qpick', 'zxs');
    click('qmode', 'c2l');
    click('qstart');
  }
  return { app, click, keyboard, start, records, dialog, explanation };
}

beforeEach(() => vi.useFakeTimers());
afterEach(() => vi.useRealTimers());

describe('车牌测验答对自动跳题', () => {
  it('答对先显示反馈，随后自动进入下一题', () => {
    const game = trainer();
    game.start();
    game.click('qans', 'A');
    expect(game.app.innerHTML).toContain('答对了');
    expect(game.app.innerHTML).toContain('第 1 / 4 题');
    vi.runOnlyPendingTimers();
    expect(game.app.innerHTML).toContain('第 2 / 4 题');
    expect(game.app.innerHTML).not.toContain('答对了');
  });
  it('答错停留并保留解析，手动继续后才到下一题', () => {
    const game = trainer();
    game.start();
    game.click('qans', 'B');
    vi.advanceTimersByTime(5000);
    expect(game.app.innerHTML).toContain('第 1 / 4 题');
    expect(game.app.innerHTML).toContain('应该是');
    game.click('qnext');
    expect(game.app.innerHTML).toContain('第 2 / 4 题');
  });
  it('答对后提前点下一题，不会再跳过一题', () => {
    const game = trainer();
    game.start();
    game.click('qans', 'A');
    game.click('qnext');
    vi.advanceTimersByTime(5000);
    expect(game.app.innerHTML).toContain('第 2 / 4 题');
  });
  it('切换模式后返回测验，不会被旧定时器跳题', () => {
    const game = trainer();
    game.start();
    game.click('qans', 'A');
    game.click('tab', 'learn');
    vi.advanceTimersByTime(5000);
    game.click('tab', 'quiz');
    expect(game.app.innerHTML).toContain('第 1 / 4 题');
  });
  it('退出并重新开始后，不会被旧定时器跳题', () => {
    const game = trainer();
    game.start();
    game.click('qans', 'A');
    game.click('qquit');
    game.click('qstart');
    vi.advanceTimersByTime(5000);
    expect(game.app.innerHTML).toContain('第 1 / 4 题');
  });
  it('查看关键词解释时暂停自动跳题', () => {
    const game = trainer();
    game.start();
    game.click('qans', 'A');
    game.click('explain', '京A:北京');
    expect(game.dialog.open).toBe(true);
    vi.advanceTimersByTime(5000);
    game.click('expclose');
    expect(game.app.innerHTML).toContain('第 1 / 4 题');
  });
  it('最后一题答对自动显示结果，重复答题不重复计分', () => {
    const game = trainer();
    game.start();
    for (let index = 0; index < 4; index++) {
      game.click('qans', 'A');
      game.click('qans', 'A');
      vi.runOnlyPendingTimers();
    }
    expect(game.app.innerHTML).toContain('本轮结果');
    expect(game.app.innerHTML).toContain('4/4');
    const records = JSON.parse(game.records.get('plate-stats-v1'));
    expect(Object.values(records).reduce((sum, item) => sum + item.c, 0)).toBe(4);
  });
  it('键盘答对也自动跳题，Enter 手动继续不连跳', () => {
    const game = trainer();
    game.start();
    game.keyboard('A');
    vi.runOnlyPendingTimers();
    expect(game.app.innerHTML).toContain('第 2 / 4 题');
    game.keyboard('A');
    game.keyboard('Enter');
    vi.advanceTimersByTime(5000);
    expect(game.app.innerHTML).toContain('第 3 / 4 题');
  });
});

describe('车牌辅助记法', () => {
  const data = (() => {
    const context = {};
    runInNewContext(`${scripts[0]};this.DATA=DATA;`, context);
    return context.DATA.flatMap((province) => province.cities);
  })();
  const withAux = data.filter((city) => city.aux);

  it('英文首字母、字母读音与字形物件都对得上号段字母', () => {
    expect(withAux.length).toBeGreaterThan(40);
    const sound = { G: '鸡', K: '开' };
    const shape = { E: '梳子', J: '鱼钩', K: '踢腿的人' };
    for (const city of withAux) {
      const { type, word, text } = city.aux;
      expect(text, city.key).toBeTruthy();
      if (type === 'en') expect(word[0].toUpperCase(), city.key).toBe(city.letter);
      else if (type === 'sound') expect(word, city.key).toBe(sound[city.letter]);
      else expect(word, city.key).toBe(shape[city.letter]);
    }
  });

  it('解释里展示辅助记法，遮字自测时先不展示', () => {
    const game = trainer();
    game.click('lprov', 'shandong');
    expect(game.app.innerHTML).toContain('+英');
    game.click('explain', '鲁B:青岛');
    expect(game.explanation.innerHTML).toContain('辅助记法 · 英文单词');
    expect(game.explanation.innerHTML).toContain('<b>B</b>eer');
    game.click('expclose');
    game.click('lhide');
    game.click('explain', '鲁B:青岛');
    expect(game.explanation.innerHTML).not.toContain('辅助记法');
    expect(game.explanation.innerHTML).not.toContain('eer');
  });
});
