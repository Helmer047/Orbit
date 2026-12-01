import type { TestCase } from "../types/studio";

export function runtimeProbe(token: string, origin: string, cases: TestCase[] = []): string {
  return `
// Install BEFORE the application imports read storage. Never touch user storage.
const makeTestStorage = () => {
  const data = new Map();
  return { get length() { return data.size; }, key: i => Array.from(data.keys())[i] ?? null,
    getItem: key => data.get(String(key)) ?? null, setItem: (key, value) => data.set(String(key), String(value)),
    removeItem: key => data.delete(String(key)), clear: () => data.clear() };
};
Object.defineProperty(window, 'localStorage', { configurable: true, value: makeTestStorage() });
Object.defineProperty(window, 'sessionStorage', { configurable: true, value: makeTestStorage() });
const errors = [];
const record = value => errors.push(String(value?.message || value).slice(0, 500));
window.addEventListener('error', event => record(event.error || event.message));
window.addEventListener('unhandledrejection', event => record(event.reason));
const originalError = console.error;
console.error = (...args) => { record(args.join(' ')); originalError.apply(console, args); };
let sent = false;
const started = Date.now();
const timer = setInterval(() => {
  const root = document.getElementById('root');
  const mounted = !!root && root.childElementCount > 0;
  if (!mounted && Date.now() - started < 8000) return;
  if (sent) return;
  sent = true;
  clearInterval(timer);
  setTimeout(async () => {
    let storage = true;
    let storageError = '';
    const key = '__orbit_test_' + ${JSON.stringify(token)};
    try { localStorage.setItem(key, 'ok'); storage = localStorage.getItem(key) === 'ok'; }
    catch (error) { storage = false; storageError = String(error); }
    finally { try { localStorage.removeItem(key); } catch {} }
    const business = {};
    for (const test of ${JSON.stringify(cases.filter((item) => item.kind === "business"))}) {
      if (!test.actions?.length || !test.assertion) {
        business[test.id] = { status: 'blocked', actual: 'AI 未提供可执行的 DOM 操作和断言，平台未验证该用例。' };
        continue;
      }
      try {
        for (const step of test.actions) {
          const element = document.querySelector(step.selector);
          if (!element) throw new Error('找不到操作元素：' + step.selector);
          if (step.action === 'fill') {
            if (!('value' in element)) throw new Error('元素不可填写：' + step.selector);
            const setter = Object.getOwnPropertyDescriptor(element.tagName === 'TEXTAREA' ? HTMLTextAreaElement.prototype : element.tagName === 'SELECT' ? HTMLSelectElement.prototype : HTMLInputElement.prototype, 'value')?.set;
            if (setter) setter.call(element, step.value ?? ''); else element.value = step.value ?? '';
            element.dispatchEvent(new Event('input', { bubbles: true }));
            element.dispatchEvent(new Event('change', { bubbles: true }));
          } else element.click();
          await new Promise(resolve => setTimeout(resolve, 150));
        }
        let match, observed = '';
        const deadline = Date.now() + 2000;
        do {
          match = document.querySelector(test.assertion.selector);
          observed = match?.textContent?.trim() ?? '';
          if (match && observed.includes(test.assertion.containsText)) break;
          await new Promise(resolve => setTimeout(resolve, 100));
        } while (Date.now() < deadline);
        const passed = !!match && observed.includes(test.assertion.containsText);
        business[test.id] = { status: passed ? 'passed' : 'failed', actual: passed ? '已观察到：' + observed.slice(0, 300) : '预期 ' + test.assertion.selector + ' 包含「' + test.assertion.containsText + '」，实际为「' + observed.slice(0, 300) + '」' };
      } catch (error) { business[test.id] = { status: 'failed', actual: String(error).slice(0, 500) }; }
    }
    window.parent.postMessage({ orbitTest: ${JSON.stringify(token)}, mounted, errors, storage, storageError, business }, ${JSON.stringify(origin)});
  }, 3000);
}, 100);
`;
}
