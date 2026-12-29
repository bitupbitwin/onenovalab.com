import { useState } from 'react';
import { FileUp } from 'lucide-react';
import { Dialog } from './forms';
import { classify, totals, yuan, type Statement } from './ledger';
import { parseBackup, statementSchema } from './vault';

export function StatementUpload({
  data,
  change,
  close,
  disabled,
}: {
  data: Statement;
  change: (data: Statement, message: string) => void;
  close: () => void;
  disabled: boolean;
}) {
  const [next, setNext] = useState<Statement>();
  const [error, notify] = useState('');
  const [reading, wait] = useState(false);
  async function pick(file?: File) {
    setNext(undefined);
    notify('');
    if (!file) return;
    wait(true);
    try {
      if (file.size > 1024 * 1024) throw Error();
      const content = await file.text();
      const parsed = JSON.parse(content);
      const plan = parsed?.format === 1 ? parseBackup(content) : null;
      const value = plan ? classify(plan.statement, plan.plan.mealChoices) : statementSchema.parse(parsed);
      if (!value.charges.length && !value.orders.length) throw Error();
      setNext(value);
    } catch {
      notify('文件无效。请选择非空的住院账本或完整小家计划 JSON 备份。');
    } finally {
      wait(false);
    }
  }
  return (
    <Dialog title="上传账本" close={close}>
      <div className="modalbody formstack">
        <p>选择小家计划 JSON 文件。确认后只替换费用记录，家庭资料和规划保持不变。请先备份当前账本。</p>
        <label>
          选择文件
          <input
            type="file"
            accept=".json,application/json"
            disabled={reading}
            onChange={(e) => pick(e.target.files?.[0])}
          />
        </label>
        {error && <p role="alert">{error}</p>}
        {next && (
          <div role="status">
            <p>
              住院清单 {next.charges.length} 条，交易 {next.orders.length} 笔。
            </p>
            <div className="bill-result">
              <span>当前合计</span>
              <b>{yuan(totals(data).total)}</b>
            </div>
            <div className="bill-result">
              <span>文件合计</span>
              <b>{yuan(totals(next).total)}</b>
            </div>
          </div>
        )}
      </div>
      <div className="actions">
        <button onClick={close}>取消</button>
        <button
          className="primary"
          disabled={disabled || !next || reading}
          onClick={() => {
            if (next) {
              change(next, '已替换账本');
              close();
            }
          }}
        >
          <FileUp />
          确认替换账本
        </button>
      </div>
    </Dialog>
  );
}
