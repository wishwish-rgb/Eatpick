import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import type { FormEvent } from "react";
import { Heart, MessageCircle, Send, Trash2, X } from "lucide-react";
import { getSocialAuthClient } from "./auth";
import { type FeedPost, type PostImage, type Profile } from "./community-data";

export function PostPhotoGallery({
  postId,
  images,
  menuName,
}: {
  postId: string;
  images: PostImage[];
  menuName: string | null;
}) {
  const [urls, setUrls] = useState<Record<string, string>>({});
  const [active, setActive] = useState(0);
  const [failed, setFailed] = useState(false);
  const image = images[Math.min(active, images.length - 1)];

  useEffect(() => {
    let current = true;
    setFailed(false);
    if (!image || urls[image.id]) return;
    void getSocialAuthClient()
      .then(async (client) => {
        if (!client) throw new Error("로그인 상태를 확인해 주세요.");
        const { data, error } = await client.storage
          .from("community-post-media")
          .createSignedUrl(image.storage_path, 1800);
        if (error || !data?.signedUrl) throw error ?? new Error();
        if (current)
          setUrls((previous) => ({ ...previous, [image.id]: data.signedUrl }));
      })
      .catch(() => {
        if (current) setFailed(true);
      });
    return () => {
      current = false;
    };
  }, [image, urls]);

  if (!images.length) return null;
  const selected = image;
  const url = urls[selected?.id ?? ""];
  return (
    <figure
      className="community-gallery"
      aria-label={`${menuName ?? "음식"} 후기 사진`}
    >
      <div className="community-gallery-frame">
        {url ? (
          <img
            src={url}
            alt={`${menuName ?? "음식"} 사진 ${active + 1}`}
            loading="lazy"
          />
        ) : (
          <span
            className={`community-gallery-loading${failed ? " is-error" : ""}`}
            aria-label={failed ? "사진을 불러오지 못함" : "사진을 불러오는 중"}
          >
            {failed ? "사진을 불러오지 못했어요" : ""}
          </span>
        )}
        {images.length > 1 && (
          <>
            <button
              type="button"
              className="community-gallery-arrow is-prev"
              aria-label="이전 사진"
              onClick={() =>
                setActive(
                  (value) => (value - 1 + images.length) % images.length,
                )
              }
            >
              ‹
            </button>
            <button
              type="button"
              className="community-gallery-arrow is-next"
              aria-label="다음 사진"
              onClick={() => setActive((value) => (value + 1) % images.length)}
            >
              ›
            </button>
            <span className="community-gallery-count">
              {active + 1} / {images.length}
            </span>
          </>
        )}
      </div>
      {images.length > 1 && (
        <div className="community-gallery-dots" aria-label="사진 선택">
          {images.map((image, index) => (
            <button
              key={image.id}
              type="button"
              aria-label={`${index + 1}번째 사진`}
              aria-current={active === index ? "true" : undefined}
              onClick={() => setActive(index)}
            />
          ))}
        </div>
      )}
    </figure>
  );
}

type Comment = {
  id: string;
  post_id: string;
  user_id: string;
  parent_id: string | null;
  body: string;
  created_at: string;
  likes: { count: number }[];
  my_like: { user_id: string }[];
};

const commentTime = new Intl.DateTimeFormat("ko-KR", {
  month: "short",
  day: "numeric",
  hour: "numeric",
  minute: "2-digit",
});

function CommentBadge({ name }: { name: string }) {
  return (
    <span className="community-comment-avatar" aria-hidden="true">
      {Array.from(name.trim()).slice(0, 2).join("") || "잇픽"}
    </span>
  );
}

export function CommentSheet({
  open,
  post,
  userId,
  onClose,
  onCommented,
}: {
  open: boolean;
  post: FeedPost | null;
  userId: string;
  onClose: () => void;
  onCommented: (postId: string, delta: number) => void;
}) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const [comments, setComments] = useState<Comment[]>([]);
  const [profiles, setProfiles] = useState<Record<string, Profile>>({});
  const [body, setBody] = useState("");
  const [reply, setReply] = useState<Comment | null>(null);
  const [editing, setEditing] = useState<Comment | null>(null);
  const [loading, setLoading] = useState(false);
  const [posting, setPosting] = useState(false);
  const [error, setError] = useState("");
  const [offset, setOffset] = useState(0);
  const [hasMore, setHasMore] = useState(false);
  const [pendingLikes, setPendingLikes] = useState<string[]>([]);
  const commentsPerPage = 40;
  const focusedPost = post?.id ?? "";

  useLayoutEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (open && !dialog.open) dialog.showModal();
    if (!open && dialog.open) dialog.close();
    return () => {
      if (dialog.open) dialog.close();
    };
  }, [open]);

  useEffect(() => {
    if (!open || !focusedPost) return;
    let active = true;
    setLoading(true);
    setError("");
    void getSocialAuthClient()
      .then(async (client) => {
        if (!client) throw new Error("로그인 상태를 확인해 주세요.");
        const { data, error: fetchError } = await client
          .from("community_comments")
          .select(
            "id,post_id,user_id,parent_id,body,created_at,likes:community_comment_likes(count),my_like:community_comment_likes(user_id)",
          )
          .eq("post_id", focusedPost)
          .eq("my_like.user_id", userId)
          .order("created_at", { ascending: false })
          .range(offset, offset + commentsPerPage);
        if (fetchError) throw fetchError;
        const rows = ((data ?? []) as Comment[])
          .slice(0, commentsPerPage)
          .reverse();
        const userIds = [...new Set(rows.map((comment) => comment.user_id))];
        const profileResult = userIds.length
          ? await client
              .from("community_profiles")
              .select("user_id,nickname,bio,avatar_style,avatar_path")
              .in("user_id", userIds)
          : { data: [], error: null };
        if (profileResult.error) throw profileResult.error;
        if (!active) return;
        setComments((current) => (offset === 0 ? rows : [...rows, ...current]));
        setProfiles((current) => ({
          ...current,
          ...Object.fromEntries(
            (profileResult.data ?? []).map((profile) => [
              (profile as Profile).user_id,
              profile as Profile,
            ]),
          ),
        }));
        setHasMore((data ?? []).length > commentsPerPage);
      })
      .catch(() => {
        if (active) setError("댓글을 불러오지 못했어요. 다시 시도해 주세요.");
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [open, focusedPost, userId, offset]);

  useEffect(() => {
    if (open) return;
    setComments([]);
    setProfiles({});
    setBody("");
    setReply(null);
    setEditing(null);
    setOffset(0);
    setHasMore(false);
    setError("");
  }, [open]);

  async function submitComment(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!post || posting || !body.trim()) return;
    setPosting(true);
    setError("");
    try {
      const client = await getSocialAuthClient();
      if (!client) throw new Error("로그인 상태를 확인해 주세요.");
      if (editing) {
        const { error: updateError } = await client
          .from("community_comments")
          .update({ body: body.trim() })
          .eq("id", editing.id)
          .eq("user_id", userId);
        if (updateError) throw updateError;
        setComments((current) =>
          current.map((item) =>
            item.id === editing.id ? { ...item, body: body.trim() } : item,
          ),
        );
        setEditing(null);
      } else {
        const { data, error: insertError } = await client
          .from("community_comments")
          .insert({
            post_id: post.id,
            user_id: userId,
            parent_id: reply?.id ?? null,
            body: body.trim(),
          })
          .select("id,post_id,user_id,parent_id,body,created_at")
          .single();
        if (insertError) throw insertError;
        setComments((current) => [
          ...current,
          {
            ...(data as Omit<Comment, "likes" | "my_like">),
            likes: [],
            my_like: [],
          },
        ]);
        onCommented(post.id, 1);
        setReply(null);
      }
      setBody("");
    } catch {
      setError(
        "댓글을 저장하지 못했어요. 작성한 내용은 남아 있으니 다시 시도해 주세요.",
      );
    } finally {
      setPosting(false);
    }
  }

  async function toggleLike(comment: Comment) {
    if (pendingLikes.includes(comment.id)) return;
    setPendingLikes((items) => [...items, comment.id]);
    setComments((items) =>
      items.map((item) =>
        item.id === comment.id
          ? {
              ...item,
              likes: [
                {
                  count: Math.max(
                    0,
                    (item.likes?.[0]?.count ?? 0) +
                      (item.my_like?.length ? -1 : 1),
                  ),
                },
              ],
              my_like: item.my_like?.length ? [] : [{ user_id: userId }],
            }
          : item,
      ),
    );
    try {
      const client = await getSocialAuthClient();
      if (!client) throw new Error();
      const query = client.from("community_comment_likes");
      const { error: changeError } = comment.my_like?.length
        ? await query
            .delete()
            .eq("comment_id", comment.id)
            .eq("user_id", userId)
        : await query.insert({ comment_id: comment.id, user_id: userId });
      if (changeError) throw changeError;
    } catch {
      setComments((items) =>
        items.map((item) =>
          item.id === comment.id
            ? { ...item, likes: comment.likes, my_like: comment.my_like }
            : item,
        ),
      );
      setError("좋아요를 저장하지 못했어요.");
    } finally {
      setPendingLikes((items) => items.filter((id) => id !== comment.id));
    }
  }

  async function removeComment(comment: Comment) {
    if (!window.confirm("이 댓글을 삭제할까요?")) return;
    try {
      const client = await getSocialAuthClient();
      if (!client) throw new Error();
      const descendants = comment.parent_id
        ? { count: 0, error: null }
        : await client
            .from("community_comments")
            .select("id", { count: "exact", head: true })
            .eq("parent_id", comment.id);
      if (descendants.error) throw descendants.error;
      const { error: deleteError } = await client
        .from("community_comments")
        .delete()
        .eq("id", comment.id)
        .eq("user_id", userId);
      if (deleteError) throw deleteError;
      const removed = new Set([
        comment.id,
        ...comments
          .filter((item) => item.parent_id === comment.id)
          .map((item) => item.id),
      ]);
      setComments((items) => items.filter((item) => !removed.has(item.id)));
      onCommented(comment.post_id, -(1 + (descendants.count ?? 0)));
    } catch {
      setError("댓글을 삭제하지 못했어요.");
    }
  }

  const title = useMemo(
    () => (post ? `${post.comment_count}개 댓글` : "댓글"),
    [post],
  );
  return (
    <dialog
      ref={dialogRef}
      className="community-dialog community-comment-dialog"
      aria-label={title}
      onCancel={(event) => {
        event.preventDefault();
        onClose();
      }}
      onClick={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <header className="community-dialog-header community-comments-heading">
        <span className="community-sheet-grabber" aria-hidden="true" />
        <div>
          <span className="eyebrow">잇픽 커뮤니티</span>
          <h2>{title}</h2>
        </div>
        <button
          type="button"
          className="community-icon"
          aria-label="댓글 닫기"
          onClick={onClose}
        >
          <X size={19} />
        </button>
      </header>
      <div className="community-comments-scroll" aria-busy={loading}>
        {error && (
          <p className="community-error" role="alert">
            {error}
          </p>
        )}
        {comments.map((comment) => {
          const profile = profiles[comment.user_id];
          const isReply = Boolean(comment.parent_id);
          return (
            <article
              key={comment.id}
              className={`community-comment${isReply ? " is-reply" : ""}`}
            >
              <CommentBadge name={profile?.nickname ?? "잇픽 멤버"} />
              <div className="community-comment-copy">
                <p>
                  <strong>{profile?.nickname ?? "잇픽 멤버"}</strong>
                  <time dateTime={comment.created_at}>
                    {commentTime.format(new Date(comment.created_at))}
                  </time>
                </p>
                <div className="community-comment-body">{comment.body}</div>
                <div className="community-comment-actions">
                  <button
                    type="button"
                    aria-pressed={Boolean(comment.my_like?.length)}
                    onClick={() => void toggleLike(comment)}
                    disabled={pendingLikes.includes(comment.id)}
                  >
                    <Heart
                      size={14}
                      fill={comment.my_like?.length ? "currentColor" : "none"}
                    />{" "}
                    {comment.likes?.[0]?.count ?? 0}
                  </button>
                  {!isReply && (
                    <button
                      type="button"
                      onClick={() => {
                        setReply(comment);
                        setEditing(null);
                        setBody("");
                        document
                          .querySelector(".community-comment-input")
                          ?.scrollIntoView({
                            behavior: "smooth",
                            block: "nearest",
                          });
                      }}
                    >
                      답글
                    </button>
                  )}
                  {comment.user_id === userId && (
                    <>
                      <button
                        type="button"
                        onClick={() => {
                          setEditing(comment);
                          setReply(null);
                          setBody(comment.body);
                        }}
                      >
                        수정
                      </button>
                      <button
                        type="button"
                        aria-label="댓글 삭제"
                        onClick={() => void removeComment(comment)}
                      >
                        <Trash2 size={13} />
                      </button>
                    </>
                  )}
                </div>
              </div>
            </article>
          );
        })}
        {loading && !comments.length && (
          <p className="community-empty" role="status">
            댓글을 불러오는 중이에요.
          </p>
        )}
        {!loading && !comments.length && (
          <div className="community-comment-empty">
            <MessageCircle size={24} />
            <strong>첫 댓글을 남겨 보세요</strong>
            <span>기분 좋은 음식 이야기를 나눠요.</span>
          </div>
        )}
        {hasMore && (
          <button
            type="button"
            className="community-button community-comments-more"
            disabled={loading}
            onClick={() => setOffset((value) => value + commentsPerPage)}
          >
            {loading ? "불러오는 중…" : "이전 댓글 더 보기"}
          </button>
        )}
      </div>
      <form
        className="community-comment-composer"
        onSubmit={(event) => void submitComment(event)}
      >
        {(reply || editing) && (
          <div className="community-comment-context">
            <span>
              {editing
                ? "댓글 수정"
                : `${profiles[reply?.user_id ?? ""]?.nickname ?? "멤버"}님에게 답글`}
            </span>
            <button
              type="button"
              aria-label="취소"
              onClick={() => {
                setReply(null);
                setEditing(null);
                setBody("");
              }}
            >
              <X size={15} />
            </button>
          </div>
        )}
        <label className="community-comment-input">
          <span className="sr-only">댓글 작성</span>
          <textarea
            value={body}
            onChange={(event) => setBody(event.target.value)}
            rows={1}
            maxLength={500}
            placeholder="댓글을 남겨 보세요"
          />
        </label>
        <button
          className="community-comment-send"
          type="submit"
          aria-label={editing ? "댓글 수정 저장" : "댓글 보내기"}
          disabled={posting || !body.trim()}
        >
          {posting ? (
            <span className="community-mini-spinner" />
          ) : (
            <Send size={18} />
          )}
        </button>
      </form>
    </dialog>
  );
}
