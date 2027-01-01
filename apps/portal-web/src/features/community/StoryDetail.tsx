'use client';

import Link from 'next/link';
import { LocalBookmark } from './LocalBookmark';
import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { Avatar } from './Avatar';
import { authorOf, storyKindNames } from './content';
import { useDemo } from '@/features/demo/DemoProvider';
import type { Story } from './types';

export function StoryDetail(props: { story?: Story; storyId?: string }) {
  const { state } = useDemo();
  // Remount only the editor on identity/content changes, including reset to visitor.
  return <StoryDetailView key={state.activePersonaId + ':' + (props.story?.id ?? props.storyId)} {...props} />;
}

function StoryDetailView({ story: input, storyId }: { story?: Story; storyId?: string }) {
  const demo = useDemo();
  const router = useRouter();
  const [draft, setDraft] = useState('');
  const [updateDraft, setUpdateDraft] = useState('');
  const [message, setMessage] = useState('');
  const id = input?.id ?? storyId;
  const story = demo.allStories.find(item => item.id === id) ?? input;
  if (!story) return <div className="community-empty"><h1>{demo.ready ? '这条本机演示分享不存在' : '正在读取本机演示分享'}</h1><p>{demo.ready ? '它可能已在当前浏览器删除，或从未在这台设备保存。' : '静态内容与本机内容正在合并。'}</p><Link href="/community">返回生活分享</Link></div>;
  const key = 'story:' + story.id;
  const author = authorOf(story.authorId);
  const reaction = demo.actor.reactions[key];
  const related = demo.allQuestions.filter(question => story.relatedQuestionIds?.includes(question.id));
  const owner = demo.activePersona?.id === story.authorId;
  const deletable = demo.state.createdStories.some(item => item.id === story.id) && owner;
  function submitComment() {
    if (!draft.trim()) return;
    if (demo.addComment(story!.id, draft)) { setDraft(''); setMessage('演示讨论已保存到当前浏览器，没有对外发布。'); }
  }
  function submitUpdate() {
    if (!updateDraft.trim()) return;
    if (demo.addStoryUpdate(story!.id, updateDraft)) { setUpdateDraft(''); setMessage('后续结果已保存；刷新后仍会保留。'); }
  }
  return <article className="community-detail story-detail">
    <div className="community-detail-main">
      <div className="community-detail-meta"><span className={`community-kind community-kind-${story.kind}`}>{storyKindNames[story.kind]}</span><Link href={`/topics/${story.topic}`}>查看同主题</Link></div>
      <h1>{story.title}</h1>
      <p className="community-detail-lead">{story.summary}</p>
      <div className="community-author-line"><Avatar authorId={story.authorId} /><div><strong>{author.nickname}</strong><span>{author.official ? '官方站长内容' : '虚拟人物 · 演示内容'} · {story.publishedAt}</span></div></div>
      <div className="community-prose">{story.body.map((paragraph, index) => <p key={index}>{paragraph}</p>)}</div>
      {!!story.updates?.length && <section className="community-story-updates"><h2>后续结果 · {story.updates.length}</h2>{story.updates.map(update => <div key={update.id}><time>{update.publishedAt}</time><p>{update.body}</p></div>)}</section>}
      {!story.official && demo.enabled && <div className="community-reactions" aria-label="分享表态">
        {demo.canInteract ? <>
          <button type="button" aria-pressed={reaction === 'like'} onClick={() => demo.react(key, 'like')}>有用 {story.likeCount + (reaction === 'like' ? 1 : 0)}</button>
          <button type="button" aria-pressed={reaction === 'dislike'} onClick={() => demo.react(key, 'dislike')}>不太有用{reaction === 'dislike' ? ' · 已标记' : ''}</button>
          <button type="button" aria-pressed={demo.actor.bookmarks.includes(key)} onClick={() => demo.toggleBookmark(key)}>{demo.actor.bookmarks.includes(key) ? '已收藏' : '收藏'}</button>
        </> : <p>普通访客可查看完整内容。选择虚拟人物后才能收藏、表态或讨论。</p>}
      </div>}
      {story.official && !demo.enabled && <div className="community-reactions"><LocalBookmark id={story.id} /></div>}
      {story.official && <p className="community-official-note">这是站长公开记录，不使用虚拟点赞或讨论。<Link href={story.sourceHref!}>阅读完整原文 →</Link></p>}
      {owner && !story.official && <section className="community-owner-tools"><h2>作者后续</h2><p>只有当前演示作者可以给自己的分享添加后续；移除模块不会删除这段经历。</p><label htmlFor="story-update">补充一段时间后的结果</label><textarea id="story-update" rows={4} maxLength={3000} value={updateDraft} onChange={event => setUpdateDraft(event.target.value)} /><button type="button" disabled={!updateDraft.trim() || !demo.canInteract} onClick={submitUpdate}>保存后续结果</button>
        {deletable && <button className="community-danger" type="button" onClick={() => { if (confirm('只删除这条由当前人物创建的本机演示分享？')) { if (demo.deleteStory(story.id)) router.push('/community'); } }}>删除本机演示分享</button>}
      </section>}
      {!!related.length && <section className="community-related"><h2>这个问题有独立讨论</h2>{related.map(question => <Link key={question.id} href={`/questions/${question.id}`}><span>互助问答</span><strong>{question.title}</strong><small>{question.answers.length} 个回答 →</small></Link>)}</section>}
      {!story.official && <section className="community-comments"><h2>讨论 · {story.comments.length}</h2>
        {story.comments.map(comment => <div className="community-comment" key={comment.id}><Avatar authorId={comment.authorId} small /><div><strong>{authorOf(comment.authorId).nickname}<time>{comment.publishedAt}</time></strong><p>{comment.body}</p></div></div>)}
        {demo.enabled && (demo.canInteract ? <div className="community-compose"><label htmlFor="story-comment">以 {demo.activePersona!.nickname} 的身份补充演示讨论</label><textarea id="story-comment" rows={4} maxLength={1000} value={draft} onChange={event => setDraft(event.target.value)} placeholder="写下与这段经历有关的补充；内容只保存在本机。" /><div><small>{draft.length} / 1000 · 不公开</small><button type="button" disabled={!draft.trim() || !demo.ready} onClick={submitComment}>保存演示讨论</button></div></div> : <p className="community-visitor-note">访客只读。选择虚拟人物后可彩排评论。</p>)}
        {message && <p role="status">{message}</p>}
      </section>}
    </div>
    <aside className="community-author-card"><Avatar authorId={story.authorId} /><h2>{author.nickname}</h2><p>{author.bio}</p>{!author.official && <Link href={`/people/${story.authorId}`}>查看人物公开主页 →</Link>}{author.official && <Link href="/life">查看站长人生记录 →</Link>}</aside>
  </article>;
}
