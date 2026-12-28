import { messages } from '@/messages/zh-CN';
import { useRef, useState } from 'react';
import { Copy, Download, Check } from 'lucide-react';
import { type Plan, today } from './model';
import { projectBrief } from './brief';
export default function BriefPanel({ plan }: { plan: Plan }) {
  const [detailed, include] = useState(false);
  const [notice, notify] = useState('');
  const box = useRef<HTMLTextAreaElement>(null);
  const content = projectBrief(plan, location.origin + messages.account.menu.familyHref, detailed);
  async function copy() {
    try {
      await navigator.clipboard.writeText(content);
      notify('已复制，可粘贴到「育儿」项目的对话中。');
    } catch {
      box.current?.focus();
      box.current?.select();
      notify('已选中摘要，请使用设备的复制功能。');
    }
  }
  function download() {
    const url = URL.createObjectURL(new Blob([content], { type: 'text/markdown;charset=utf-8' }));
    const a = document.createElement('a');
    a.href = url;
    a.download = '小家计划_育儿项目摘要_' + today() + '.md';
    document.body.appendChild(a);
    a.click();
    a.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 30000);
    notify('如未开始下载，可复制摘要。');
  }
  return (
    <>
      <div className="modalbody export">
        <p>复制后可粘贴到「育儿」对话，或下载文件作为项目资料。导出的是当前快照，后续修改需重新导出。</p>
        <label className="include">
          <input
            type="checkbox"
            checked={detailed}
            onChange={(e) => {
              include(e.target.checked);
              notify('');
            }}
          />
          包含地址线索、个人节点、自定义行动和备注
        </label>
        <p className="hint">摘要包含宝宝称呼和出生日期。请确认项目的访问权限后再添加。</p>
        <textarea ref={box} aria-label="项目摘要预览" readOnly value={content} rows={11} />
        {notice && (
          <p className="hint" role="status">
            {notice}
          </p>
        )}
      </div>
      <div className="actions">
        <button onClick={download}>
          <Download />
          下载文件
        </button>
        <button className="primary" onClick={copy}>
          {notice.startsWith('已复制') ? <Check /> : <Copy />}复制摘要
        </button>
      </div>
    </>
  );
}
