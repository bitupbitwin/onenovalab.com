import type { Metadata } from 'next';
import Link from 'next/link';
import { DemoSwitch } from '@/features/demo/DemoSwitch';
import { isCommunityDemoEnabled } from '@/features/demo/config';

export const metadata: Metadata = {
  title: '关于 OneNova Lab',
  description: '记录自己的生活，借鉴别人的人生，让每一个人少走一些弯路。',
};

const faqs = [
  ['为什么创建 OneNova Lab？', '因为很多生活问题没有适合所有人的标准答案，却可以从别人的过程里少踩一个坑。站长从新房、用车和迎接宝宝等自己的事情做起，希望把清单、工具和经历放在能持续补充的地方。'],
  ['网站上有哪些内容？', '有生活分享、互助问答、主题与模块、公开工具和可下载内容。分享负责说完整过程，问答负责讨论一个具体问题，两者可以关联但不混成同一类内容。'],
  ['虚拟用户是真实用户吗？', '不是。小禾、阿远、慢跑的老周和林小北，以及他们的资料与内容都是原创虚构彩排数据。普通虚拟用户不代表已经开放注册，也不对应任何真实会员。'],
  ['站长发布的内容是什么？', '目前站长的公开记录来自网站已有的人生记录，会明确标为“官方站长内容”。虚拟内容、站长公开内容和站长私有资料分别处理，不相互导入。'],
  ['如何记录、分享和帮助他人？', '演示环境中，可以切换人物，写分享、提问、回答、追问、收藏并补充后续结果，操作只存当前浏览器。正式网站尚未开放公众投稿；将来若开放，需要单独设计预览、公开范围、审核和撤回。'],
  ['如何保护个人隐私？', '本机手记、真实常用模块和家庭资料不会因为演示操作而公开。儿童、医疗、账本及其他敏感资料不应被复制进虚拟人物内容。未来社区仍需明确公开字段、访问校验和删除恢复规则。'],
  ['平台目前处于什么发展阶段？', '仍处于产品与内容结构的早期验证阶段，重点是传播、复用、回访和内容积累。会员、真实多用户权限、付费和商业合作都不是本次已经上线的能力。'],
  ['如何提出建议和反馈？', '可以先记下具体页面、遇到的问题和希望改进的地方，再通过网站联系页发送。不要为了方便反馈而提交儿童资料、病历、账号凭据或其他敏感信息。'],
  ['为什么要同时保留工具和人生记录？', '工具解决一个明确动作，经历说明当时为什么这样选、后来是否有效。把两者放在一起，是希望读完别人的故事以后，可以按自己的条件行动，也能回来补充新的结果。'],
] as const;

export default function AboutPage() {
  return <div className="site-page about-community">
    <DemoSwitch />
    <header><span className="on-eyebrow on-eyebrow-cjk">关于这座生活经验社区</span><h1>让一个人的经历，成为另一个人的参考</h1><p>记录自己的生活，借鉴别人的人生，让每一个人少走一些弯路。这里围绕真实生活问题组织内容，而不是围绕热度制造信息。</p></header>
    <section><h2>你在这里可以怎么走</h2><ol className="about-path"><li><span>01</span><strong>记录经历</strong><p>把当时的环境、做过的尝试和后续结果说清楚。</p></li><li><span>02</span><strong>提出问题</strong><p>围绕一个具体问题收集不同人的做法，不把问题伪装成文章。</p></li><li><span>03</span><strong>找到办法</strong><p>从回答、清单和工具中选择适合自己条件的部分。</p></li><li><span>04</span><strong>回来补充</strong><p>过了一段时间再写反馈，让经验包含变化和不适用的地方。</p></li></ol></section>
    {isCommunityDemoEnabled && <section className="about-demo-note"><h2>当前环境正在彩排</h2><p>四位虚拟人物及其发布内容均为原创虚构；发布、互动和模块选择只保存在当前浏览器。恢复初始演示只清理这套彩排数据，不改变真实手记、真实收藏或家庭资料。</p><Link href="/community">进入生活分享 →</Link></section>}
    <section className="about-faq"><h2>常见问题</h2>{faqs.map(([question, answer], index) => <details key={question} open={index === 0}><summary>{question}</summary><p>{answer}</p></details>)}</section>
    <section className="about-maker"><h2>网站制作与联系</h2><p>OneNova Lab 目前由站长持续设计和开发。这个页面说明网站正在做什么，不代表存在未披露的团队、用户规模、融资或商业合作。</p><Link href="/contact">前往联系页 →</Link></section>
  </div>;
}
