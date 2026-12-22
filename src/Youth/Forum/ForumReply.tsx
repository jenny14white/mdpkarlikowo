import { EmojiReactions } from '../../../components/EmojiReactions';
import type { UseYouthForumReturn } from '../../../hooks/useYouthForum';
import type {
  ForumThread,
  ForumReply as ForumReplyRecord,
} from '../../../types/forum';

type Props = {
  h: UseYouthForumReturn;
  thread: ForumThread;
  reply: ForumReplyRecord;
};

export function ForumReply({ h, thread, reply }: Props) {
  if (reply.deleted) return null;

  return (
    <>
      <p className="youth-forum-post-content">{reply.content}</p>
      <EmojiReactions
        threadId={thread.id}
        replyId={reply.id}
        reactions={reply.reactions}
        canReact={h.capabilities.canReply && thread.status === 'open'}
        disabled={h.busy || !h.repliesReady}
        onReact={(emoji, active) =>
          h.reactToContent(thread.id, reply.id, emoji, active)
        }
      />
    </>
  );
}

export default ForumReply;
