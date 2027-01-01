'use client';

import Link from 'next/link';
import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { Avatar } from './Avatar';
import { authorOf } from './content';
import { useDemo } from '@/features/demo/DemoProvider';
import type { Question } from './types';

function AnswerStage({ authorId }: { authorId: string }) {
  const author = authorOf(authorId);
  return <>{'stage' in author ? author.stage : '虚拟人物'}</>;
}

export function QuestionDetail(props: { question?: Question; questionId?: string }) {
  const { state } = useDemo();
  // Remount only the editor on identity/content changes, including reset to visitor.
  return <QuestionDetailView key={state.activePersonaId + ':' + (props.question?.id ?? props.questionId)} {...props} />;
}

function QuestionDetailView({ question: input, questionId }: { question?: Question; questionId?: string }) {
  const demo = useDemo();
  const router = useRouter();
  const [draft, setDraft] = useState('');
  const [commentDraft, setCommentDraft] = useState('');
  const [outcome, setOutcome] = useState('');
  const [selectedAnswer, setSelectedAnswer] = useState('');
  const [message, setMessage] = useState('');
  const id = input?.id ?? questionId;
  const question = demo.allQuestions.find(item => item.id === id) ?? input;
  if (!question) return <div className="community-empty"><h1>{demo.ready ? '这个本机演示问题不存在' : '正在读取本机演示问题'}</h1><Link href="/questions">返回互助问答</Link></div>;
  const key = 'question:' + question.id;
  const followKey = 'follow:' + question.id;
  const related = question.relatedStoryId ? demo.allStories.find(story => story.id === question.relatedStoryId) : undefined;
  const owner = demo.activePersona?.id === question.authorId;
  const answers = [...question.answers].sort((a, b) => Number(!!b.accepted) - Number(!!a.accepted));
  const deletable = demo.state.createdQuestions.some(item => item.id === question.id) && owner;
  function submitAnswer() {
    if (!draft.trim()) return;
    if (demo.addAnswer(question!.id, draft)) { setDraft(''); setMessage('演示回答已保存到当前浏览器，没有对外发布。'); }
  }
  function submitComment() {
    if (!commentDraft.trim()) return;
    if (demo.addComment(question!.id, commentDraft, owner ? 'followup' : 'comment')) { setCommentDraft(''); setMessage('补充已保存到本机演示。'); }
  }
  function resolve() {
    if (!outcome.trim()) return;
    if (demo.resolveQuestion(question!.id, selectedAnswer || undefined, outcome)) setMessage('问题已标记解决，并补充了最终结果。');
  }
  return <div className="community-detail question-detail">
    <div className="community-detail-main">
      <div className="community-detail-meta"><span className="community-kind">互助问答 · {question.status === 'waiting' ? '等待回答' : question.status === 'answered' ? '已有回答' : '已解决'}</span><Link href={`/topics/${question.topic}`}>查看同主题</Link></div>
      <h1>{question.title}</h1>
      <div className="question-tags">{question.tags.map(tag => <span key={tag}>{tag}</span>)}</div>
      <div className="community-prose question-context">{question.details.map((paragraph, index) => <p key={index}>{paragraph}</p>)}</div>
      <div className="community-author-line"><Avatar authorId={question.authorId} /><div><strong>{authorOf(question.authorId).nickname}</strong><span>虚拟人物 · {question.askedAt}</span></div></div>
      <div className="community-reactions">{demo.canInteract ? <><button type="button" aria-pressed={demo.actor.following.includes(followKey)} onClick={() => demo.toggleFollow(followKey)}>{demo.actor.following.includes(followKey) ? '已关注问题' : '关注问题'}</button><button type="button" aria-pressed={demo.actor.bookmarks.includes(key)} onClick={() => demo.toggleBookmark(key)}>{demo.actor.bookmarks.includes(key) ? '已收藏' : '收藏问题'}</button></> : <p>访客可阅读问题与全部回答；选择虚拟人物后可参与。</p>}</div>
      {related && <aside className="community-related-story"><span>关联生活分享，不是回答</span><Link href={related.official ? related.sourceHref! : `/community/${related.id}`}>{related.title} →</Link></aside>}
      {!!question.comments?.length && <section className="community-question-followups"><h2>补充与追问</h2>{question.comments.map(comment => <div className="community-comment" key={comment.id}><Avatar authorId={comment.authorId} small /><div><strong>{authorOf(comment.authorId).nickname}<time>{comment.kind === 'followup' ? '提问者追问 · ' : ''}{comment.publishedAt}</time></strong><p>{comment.body}</p></div></div>)}</section>}
      {question.resolution && <section className="community-resolution"><strong>提问者最终反馈 · {question.resolution.resolvedAt}</strong><p>{question.resolution.outcome}</p></section>}
      <section className="community-answers"><h2>{answers.length} 个回答</h2>{answers.map(answer => <article key={answer.id} className={'community-answer' + (answer.accepted ? ' is-accepted' : '')}>
        {answer.accepted && <span className="community-accepted">提问者认为有帮助</span>}
        <div className="community-author-line"><Avatar authorId={answer.authorId} /><div><strong>{authorOf(answer.authorId).nickname}</strong><span><AnswerStage authorId={answer.authorId} /> · {answer.publishedAt}</span></div></div>
        <div className="community-prose">{answer.body.map((paragraph, index) => <p key={index}>{paragraph}</p>)}</div>
        <footer><span>{answer.helpfulCount + (demo.actor.helpfulAnswers.includes(answer.id) ? 1 : 0)} 人觉得有帮助</span>{answer.id.startsWith('local-') && <span>本机演示回答</span>}
          {owner && !question.resolution && <button type="button" aria-pressed={demo.actor.helpfulAnswers.includes(answer.id)} onClick={() => demo.markHelpful(question.id, answer.id)}>{demo.actor.helpfulAnswers.includes(answer.id) ? '已选为有帮助' : '选为有帮助'}</button>}</footer>
      </article>)}</section>
      {owner && !question.resolution && <section className="community-owner-tools"><h2>补充最终解决情况</h2><p>只有提问者能选择有帮助的回答并标记解决。</p><label>最有帮助的回答<select value={selectedAnswer} onChange={event => setSelectedAnswer(event.target.value)}><option value="">只补充结果，不指定回答</option>{answers.map(answer => <option key={answer.id} value={answer.id}>{authorOf(answer.authorId).nickname}：{answer.body[0]?.slice(0, 42)}</option>)}</select></label><label htmlFor="question-outcome">最后怎样处理，结果如何？</label><textarea id="question-outcome" rows={4} maxLength={3000} value={outcome} onChange={event => setOutcome(event.target.value)} /><button type="button" disabled={!outcome.trim()} onClick={resolve}>标记解决并保存结果</button></section>}
      {demo.enabled && (demo.canInteract ? <>
        <section className="community-compose"><label htmlFor="question-answer">以 {demo.activePersona!.nickname} 的身份写演示回答</label><textarea id="question-answer" rows={6} maxLength={3000} value={draft} onChange={event => setDraft(event.target.value)} placeholder="围绕这个问题给出经验，不要写成一篇独立生活分享。" /><div><small>{draft.length} / 3000 · 不公开</small><button type="button" disabled={!draft.trim() || !demo.ready} onClick={submitAnswer}>保存演示回答</button></div></section>
        <section className="community-compose"><label htmlFor="question-comment">{owner ? '补充问题或继续追问' : '对问题或回答补充讨论'}</label><textarea id="question-comment" rows={3} maxLength={1000} value={commentDraft} onChange={event => setCommentDraft(event.target.value)} /><div><small>只保存到本机演示</small><button type="button" disabled={!commentDraft.trim()} onClick={submitComment}>保存补充</button></div></section>
      </> : <p className="community-visitor-note">访客只读。选择虚拟人物后可彩排回答与追问。</p>)}
      {deletable && <button className="community-danger" type="button" onClick={() => { if (confirm('只删除这个由当前人物创建的本机演示问题？')) { if (demo.deleteQuestion(question.id)) router.push('/questions'); } }}>删除本机演示问题</button>}
      {message && <p role="status">{message}</p>}
    </div>
    <aside className="community-author-card"><h2>问题与回答的边界</h2><p>一个问题可以收到多个人的回答；完整经历仍留在生活分享里。两者通过稳定 ID 关联，不互相改字段。</p><Link href="/community">去看生活分享 →</Link></aside>
  </div>;
}
