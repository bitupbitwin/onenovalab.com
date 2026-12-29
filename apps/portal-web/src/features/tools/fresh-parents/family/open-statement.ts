import { updateSchema, type StatementUpdate } from './vault';

// 仅在本机账单文件发起的独立预览中接收一次。网站不会向打开方返回任何数据。
// 片段只是本次窗口的随机标识，不含账单、账户信息或密码。
export function readStatementLink(hash: string): Promise<StatementUpdate> {
  const id = /^#expenses\.([a-zA-Z0-9_-]{43})$/.exec(hash)?.[1];
  const source: Window | null = window.opener;
  return new Promise((resolve, reject) => {
    if (!id || !source) {
      reject(new Error('missing_source'));
      return;
    }
    function finish() {
      window.clearTimeout(timer);
      window.removeEventListener('message', receive);
    }
    function receive(event: MessageEvent) {
      if (
        event.origin !== 'null' ||
        event.source !== source ||
        event.data?.type !== 'onenova.statement.v1' ||
        event.data.id !== id
      )
        return;
      finish();
      try {
        const content: unknown = event.data.content;
        if (typeof content !== 'string' || content.length > 512 * 1024) throw new Error('invalid_file');
        const update = updateSchema.parse(JSON.parse(content));
        if (!update.after.edition || update.after.charges.length + update.after.orders.length === 0)
          throw new Error('empty_update');
        resolve(update);
      } catch {
        reject(new Error('invalid_file'));
      }
    }
    const timer = window.setTimeout(() => {
      finish();
      reject(new Error('timeout'));
    }, 12000);
    window.addEventListener('message', receive);
  });
}
