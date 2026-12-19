import { useEffect, useId, useRef, useState } from "react";
import type { ChangeEvent, FormEvent, ReactNode } from "react";
import {
  ArrowUpRight,
  Bell,
  Bookmark,
  BookOpen,
  Camera,
  Check,
  Heart,
  LockKeyhole,
  MessageCircle,
  MoreHorizontal,
  Pencil,
  Plus,
  RefreshCw,
  Send,
  Search,
  Trash2,
  UserRound,
  UsersRound,
  Utensils,
  X,
} from "lucide-react";
import { getSocialAuthClient } from "./auth";
import { staticMenus, type Menu } from "./catalog";
import {
  avatarBucket,
  feedPageSize,
  loadFeedPage,
  prepareAvatar,
  preparePostImage,
  profileColumns,
  postMediaBucket,
  type AvatarStyle,
  type FeedPost,
  type PostType,
  type Profile,
  type Visibility,
} from "./community-data";
import { CommentSheet, PostPhotoGallery } from "./CommunityMedia";
import "./community.css";

export type CommunityPanel =
  | "feed"
  | "popular"
  | "following"
  | "saved"
  | "profile"
  | "mine"
  | "notifications"
  | "blocked";
type Category = PostType | "all";
const categories = {
  meal: {
    label: "오늘 먹은 것",
    icon: Utensils,
    prompt: "오늘 먹은 메뉴는 어땠나요?",
  },
  diet: {
    label: "식단",
    icon: BookOpen,
    prompt: "식단이나 다음 끼니 계획을 적어 보세요.",
  },
  daily: {
    label: "일상",
    icon: MessageCircle,
    prompt: "오늘 있었던 일을 이야기해 보세요.",
  },
};
const types = Object.keys(categories) as PostType[];
const colors: Array<{ id: AvatarStyle; label: string }> = [
  { id: "peach", label: "살구" },
  { id: "sage", label: "세이지" },
  { id: "sky", label: "하늘" },
  { id: "lavender", label: "라벤더" },
  { id: "butter", label: "버터" },
];
const recipeNames = [
  "김치볶음밥",
  "떡볶이",
  "토마토 파스타",
  "비빔밥",
  "우동",
  "돈가스",
];
const menuByName = new Map(
  staticMenus.map((menu) => [menu.name.replaceAll(" ", ""), menu]),
);
const recipePicks = recipeNames.flatMap((name) => {
  const menu = menuByName.get(name.replaceAll(" ", ""));
  return menu ? [menu] : [];
});
const postDate = new Intl.DateTimeFormat("ko-KR", {
  year: "numeric",
  month: "short",
  day: "numeric",
  hour: "numeric",
  minute: "2-digit",
});

async function communityClient() {
  const client = await getSocialAuthClient();
  if (!client) throw new Error("계정 연결을 확인해 주세요.");
  return client;
}

function Avatar({
  profile,
  preview,
  large = false,
}: {
  profile?: Pick<Profile, "nickname" | "avatar_style" | "avatar_path"> | null;
  preview?: string;
  large?: boolean;
}) {
  const path = preview === undefined ? profile?.avatar_path : null;
  const [image, setImage] = useState<{ path: string; url: string } | null>(
    null,
  );

  useEffect(() => {
    if (!path) return;
    let active = true;
    let url: string | undefined;
    void communityClient()
      .then(async (client) => {
        const { data } = await client.storage.from(avatarBucket).download(path);
        if (!active || !data) return;
        url = URL.createObjectURL(data);
        setImage({ path, url });
      })
      .catch(() => {});
    return () => {
      active = false;
      if (url) URL.revokeObjectURL(url);
    };
  }, [path]);

  const url = preview ?? (image && image.path === path ? image.url : undefined);
  const name = Array.from(profile?.nickname.trim() ?? "")
    .slice(0, 2)
    .join("");
  return (
    <span
      className={`community-avatar avatar-${profile?.avatar_style ?? "peach"}${large ? " is-large" : ""}`}
      aria-hidden="true"
    >
      {url ? (
        <img src={url} alt="" />
      ) : (
        name || <UserRound size={large ? 30 : 19} />
      )}
    </span>
  );
}

function CommunityDialog({
  title,
  locked,
  onClose,
  children,
}: {
  title: string;
  locked: boolean;
  onClose: () => void;
  children: ReactNode;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    dialog.showModal();
    return () => dialog.close();
  }, []);

  return (
    <dialog
      ref={ref}
      className="community-dialog"
      aria-labelledby={titleId}
      onCancel={(event) => {
        event.preventDefault();
        if (!locked) onClose();
      }}
      onClick={(event) => {
        if (event.target === event.currentTarget && !locked) onClose();
      }}
    >
      <div className="community-dialog-inner">
        <header className="community-dialog-header">
          <h2 id={titleId}>{title}</h2>
          <button
            type="button"
            className="community-icon"
            aria-label="닫기"
            disabled={locked}
            onClick={onClose}
          >
            <X size={21} />
          </button>
        </header>
        {children}
      </div>
    </dialog>
  );
}

function ProfileEditor({
  profile,
  userId,
  onClose,
  onSave,
}: {
  profile: Profile | null;
  userId: string;
  onClose: () => void;
  onSave: (value: Profile) => void;
}) {
  const [nickname, setNickname] = useState(profile?.nickname ?? "");
  const [bio, setBio] = useState(profile?.bio ?? "");
  const [style, setStyle] = useState<AvatarStyle>(
    profile?.avatar_style ?? "peach",
  );
  const [photo, setPhoto] = useState<Blob | null>(null);
  const [preview, setPreview] = useState<string>();
  const [removePhoto, setRemovePhoto] = useState(false);
  const [processing, setProcessing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const input = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!photo) {
      setPreview(undefined);
      return;
    }
    const url = URL.createObjectURL(photo);
    setPreview(url);
    return () => URL.revokeObjectURL(url);
  }, [photo]);

  async function selectPhoto(event: ChangeEvent<HTMLInputElement>) {
    const file = event.currentTarget.files?.[0];
    event.currentTarget.value = "";
    if (!file) return;
    setProcessing(true);
    setError("");
    try {
      setPhoto(await prepareAvatar(file));
      setRemovePhoto(false);
    } catch (cause) {
      setError(
        cause instanceof Error ? cause.message : "사진을 열지 못했어요.",
      );
    } finally {
      setProcessing(false);
    }
  }

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (saving || processing) return;
    if (!nickname.trim()) {
      setError("닉네임을 입력해 주세요.");
      return;
    }
    setSaving(true);
    setError("");
    try {
      const client = await communityClient();
      const storage = client.storage.from(avatarBucket);
      let uploaded: string | undefined;
      if (photo) {
        const path = `${userId}/${crypto.randomUUID()}.jpg`;
        const { error: uploadError } = await storage.upload(path, photo, {
          contentType: "image/jpeg",
        });
        if (uploadError) throw uploadError;
        uploaded = path;
      }
      const oldPath = profile?.avatar_path;
      const patch = {
        user_id: userId,
        nickname: nickname.trim(),
        bio: bio.trim(),
        avatar_style: style,
        updated_at: new Date().toISOString(),
        ...(uploaded
          ? { avatar_path: uploaded }
          : removePhoto
            ? { avatar_path: null }
            : {}),
      };
      const { data, error: saveError } = await client
        .from("community_profiles")
        .upsert(patch, { onConflict: "user_id" })
        .select(profileColumns)
        .single();
      if (saveError) {
        if (uploaded) void storage.remove([uploaded]).catch(() => {});
        throw saveError;
      }
      const saved = data as Profile;
      if (oldPath && oldPath !== saved.avatar_path)
        void storage.remove([oldPath]).catch(() => {});
      onSave(saved);
    } catch {
      setError("프로필을 저장하지 못했어요. 잠시 후 다시 시도해 주세요.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <CommunityDialog
      title={profile ? "프로필 편집" : "프로필 만들기"}
      locked={saving || processing}
      onClose={onClose}
    >
      <form className="community-form" onSubmit={(event) => void save(event)}>
        <div className="community-photo-editor">
          <Avatar
            large
            profile={{
              nickname,
              avatar_style: style,
              avatar_path: profile?.avatar_path ?? null,
            }}
            preview={removePhoto ? "" : preview}
          />
          <div>
            <input
              ref={input}
              type="file"
              accept="image/jpeg,image/png,image/webp"
              hidden
              onChange={(event) => void selectPhoto(event)}
            />
            <div className="community-photo-buttons">
              <button
                type="button"
                className="community-button"
                disabled={processing || saving}
                onClick={() => input.current?.click()}
              >
                <Camera size={16} />{" "}
                {processing ? "사진 준비 중…" : "사진 선택"}
              </button>
              {(photo || (profile?.avatar_path && !removePhoto)) && (
                <button
                  type="button"
                  className="community-text-button"
                  disabled={saving || processing}
                  onClick={() => {
                    setPhoto(null);
                    setRemovePhoto(true);
                  }}
                >
                  사진 지우기
                </button>
              )}
            </div>
            <small>사진과 소개는 로그인한 멤버에게 보여요.</small>
          </div>
        </div>
        <label className="community-field">
          <span>닉네임</span>
          <input
            required
            maxLength={24}
            value={nickname}
            onChange={(event) => setNickname(event.target.value)}
            placeholder="사용할 닉네임"
          />
        </label>
        <label className="community-field">
          <span>
            한 줄 소개 <small>{bio.length}/180</small>
          </span>
          <textarea
            maxLength={180}
            rows={2}
            value={bio}
            onChange={(event) => setBio(event.target.value)}
            placeholder="좋아하는 음식이나 요즘 관심사"
          />
        </label>
        <fieldset className="community-avatar-options">
          <legend>기본 아바타 색상</legend>
          <div>
            {colors.map(({ id, label }) => (
              <button
                key={id}
                type="button"
                className={`avatar-choice avatar-${id}`}
                aria-label={label}
                aria-pressed={style === id}
                onClick={() => setStyle(id)}
              >
                {style === id && <Check size={16} />}
              </button>
            ))}
          </div>
        </fieldset>
        {error && (
          <p className="community-error" role="alert">
            {error}
          </p>
        )}
        <footer className="community-dialog-actions">
          <button
            type="button"
            className="community-button"
            onClick={onClose}
            disabled={saving || processing}
          >
            취소
          </button>
          <button
            type="submit"
            className="community-button is-primary"
            disabled={saving || processing}
          >
            {saving ? "저장 중…" : "프로필 저장"}
          </button>
        </footer>
      </form>
    </CommunityDialog>
  );
}

type Draft = {
  type: PostType;
  menu: string;
  body: string;
  visibility: Visibility;
  category: string;
  price: string;
  rating: string;
  spice: string;
  wantAgain: boolean;
  tags: string;
};
const emptyDraft: Draft = {
  type: "meal",
  menu: "",
  body: "",
  visibility: "private",
  category: "",
  price: "",
  rating: "",
  spice: "",
  wantAgain: false,
  tags: "",
};

const foodCategories = [
  "한식",
  "중식",
  "일식",
  "양식",
  "분식",
  "디저트",
  "카페",
  "편의점",
  "배달 음식",
  "간편식",
  "패스트푸드",
  "동남아",
  "인도·커리",
  "멕시칸",
  "해산물",
  "샐러드·건강식",
  "브런치",
  "기타",
];

type ComposerPhoto = { file: File; blob: Blob; preview: string };

function Composer({
  profile,
  draft,
  onChange,
  onClose,
  onPublish,
}: {
  profile: Profile;
  draft: Draft;
  onChange: (value: Draft) => void;
  onClose: () => void;
  onPublish: (visibility: Visibility) => void;
}) {
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [photos, setPhotos] = useState<ComposerPhoto[]>([]);
  const photosRef = useRef<ComposerPhoto[]>([]);
  const [preparing, setPreparing] = useState(false);
  const [uploadProgress, setUploadProgress] = useState(0);
  const fileInput = useRef<HTMLInputElement>(null);

  useEffect(() => {
    photosRef.current = photos;
  }, [photos]);
  useEffect(
    () => () =>
      photosRef.current.forEach((photo) => URL.revokeObjectURL(photo.preview)),
    [],
  );

  async function selectPhotos(event: ChangeEvent<HTMLInputElement>) {
    const files = Array.from(event.currentTarget.files ?? []);
    event.currentTarget.value = "";
    if (!files.length) return;
    if (photos.length + files.length > 10) {
      setError("사진은 한 게시물에 10장까지 올릴 수 있어요.");
      return;
    }
    setPreparing(true);
    setError("");
    const prepared: ComposerPhoto[] = [];
    try {
      for (const file of files) {
        const blob = await preparePostImage(file);
        prepared.push({ file, blob, preview: URL.createObjectURL(blob) });
      }
      setPhotos((current) => [...current, ...prepared]);
    } catch (cause) {
      prepared.forEach((photo) => URL.revokeObjectURL(photo.preview));
      setError(
        cause instanceof Error ? cause.message : "사진을 준비하지 못했어요.",
      );
    } finally {
      setPreparing(false);
    }
  }

  function movePhoto(index: number, direction: -1 | 1) {
    setPhotos((current) => {
      const destination = index + direction;
      if (destination < 0 || destination >= current.length) return current;
      const updated = [...current];
      [updated[index], updated[destination]] = [
        updated[destination],
        updated[index],
      ];
      return updated;
    });
  }

  async function publish(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (saving || preparing || !draft.body.trim()) return;
    if (draft.type === "meal" && !draft.menu.trim()) {
      setError("음식 후기를 나누려면 음식 이름을 적어 주세요.");
      return;
    }
    setSaving(true);
    setError("");
    try {
      const client = await communityClient();
      const hashtags = [
        ...new Set(
          draft.tags
            .split(/[\s,]+/)
            .map((tag) => tag.replace(/^#/, "").trim())
            .filter((tag) => /^[\p{L}\p{N}_-]{1,24}$/u.test(tag)),
        ),
      ].slice(0, 8);
      const { data: post, error: insertError } = await client
        .from("community_posts")
        .insert({
          user_id: profile.user_id,
          post_type: draft.type,
          menu_name: draft.type === "meal" ? draft.menu.trim() || null : null,
          body: draft.body.trim(),
          visibility: draft.visibility,
          food_category: draft.type === "meal" ? draft.category || null : null,
          price:
            draft.type === "meal" && draft.price ? Number(draft.price) : null,
          rating:
            draft.type === "meal" && draft.rating ? Number(draft.rating) : null,
          spice_level:
            draft.type === "meal" && draft.spice ? Number(draft.spice) : null,
          want_again: draft.type === "meal" ? draft.wantAgain : null,
          hashtags,
        })
        .select("id")
        .single();
      if (insertError || !post)
        throw insertError ?? new Error("게시물을 만들지 못했어요.");
      const uploaded: string[] = [];
      try {
        for (let index = 0; index < photos.length; index += 1) {
          const photo = photos[index];
          const path = `${profile.user_id}/${post.id}/${crypto.randomUUID()}.jpg`;
          const { error: uploadError } = await client.storage
            .from(postMediaBucket)
            .upload(path, photo.blob, {
              contentType: "image/jpeg",
              cacheControl: "3600",
            });
          if (uploadError) throw uploadError;
          uploaded.push(path);
          setUploadProgress(index + 1);
        }
        if (uploaded.length) {
          const { error: photoError } = await client
            .from("community_post_images")
            .insert(
              uploaded.map((storage_path, position) => ({
                post_id: post.id,
                user_id: profile.user_id,
                storage_path,
                position,
              })),
            );
          if (photoError) throw photoError;
        }
      } catch (cause) {
        if (uploaded.length)
          await client.storage
            .from(postMediaBucket)
            .remove(uploaded)
            .catch(() => {});
        await client
          .from("community_posts")
          .delete()
          .eq("id", post.id)
          .eq("user_id", profile.user_id);
        throw cause;
      }
      onPublish(draft.visibility);
    } catch {
      setError(
        "글을 저장하지 못했어요. 내용은 그대로 있으니 다시 시도해 주세요.",
      );
    } finally {
      setSaving(false);
      setUploadProgress(0);
    }
  }

  return (
    <CommunityDialog title="새 글 쓰기" locked={saving} onClose={onClose}>
      <form
        className="community-form"
        onSubmit={(event) => void publish(event)}
      >
        <div className="community-byline">
          <Avatar profile={profile} />
          <strong>{profile.nickname}</strong>
        </div>
        <div className="community-chips" role="group" aria-label="게시글 종류">
          {types.map((type) => {
            const Icon = categories[type].icon;
            return (
              <button
                key={type}
                type="button"
                aria-pressed={draft.type === type}
                onClick={() => onChange({ ...draft, type })}
              >
                <Icon size={15} /> {categories[type].label}
              </button>
            );
          })}
        </div>
        {draft.type === "meal" && (
          <>
            <label className="community-field">
              <span>음식 이름</span>
              <input
                required
                value={draft.menu}
                maxLength={80}
                onChange={(event) =>
                  onChange({ ...draft, menu: event.target.value })
                }
                placeholder="예: 김치볶음밥"
              />
            </label>
            <div className="community-review-fields">
              <label className="community-field">
                <span>음식 종류</span>
                <select
                  value={draft.category}
                  onChange={(event) =>
                    onChange({ ...draft, category: event.target.value })
                  }
                >
                  <option value="">선택해 주세요</option>
                  {foodCategories.map((category) => (
                    <option key={category} value={category}>
                      {category}
                    </option>
                  ))}
                </select>
              </label>
              <label className="community-field">
                <span>
                  가격 <small>선택</small>
                </span>
                <input
                  type="number"
                  min="0"
                  max="1000000"
                  step="500"
                  inputMode="numeric"
                  value={draft.price}
                  onChange={(event) =>
                    onChange({ ...draft, price: event.target.value })
                  }
                  placeholder="예: 9000원"
                />
              </label>
              <label className="community-field">
                <span>맛 점수</span>
                <select
                  value={draft.rating}
                  onChange={(event) =>
                    onChange({ ...draft, rating: event.target.value })
                  }
                >
                  <option value="">평가 안 함</option>
                  {[1, 1.5, 2, 2.5, 3, 3.5, 4, 4.5, 5].map((value) => (
                    <option key={value} value={value}>
                      {"★".repeat(Math.floor(value))}
                      {value % 1 ? "½" : ""} · {value.toFixed(1)}
                    </option>
                  ))}
                </select>
              </label>
              <label className="community-field">
                <span>
                  매운맛 <small>선택</small>
                </span>
                <select
                  value={draft.spice}
                  onChange={(event) =>
                    onChange({ ...draft, spice: event.target.value })
                  }
                >
                  <option value="">선택 안 함</option>
                  {[1, 2, 3, 4, 5].map((value) => (
                    <option key={value} value={value}>
                      {"🌶️".repeat(value)} {value}단계
                    </option>
                  ))}
                </select>
              </label>
            </div>
            <label className="community-reorder-toggle">
              <input
                type="checkbox"
                checked={draft.wantAgain}
                onChange={(event) =>
                  onChange({ ...draft, wantAgain: event.target.checked })
                }
              />
              <span className="community-check-mark">
                <Check size={14} />
              </span>
              <span>다시 먹고 싶어요</span>
            </label>
          </>
        )}
        <section className="community-upload-area" aria-label="사진 추가">
          <input
            ref={fileInput}
            type="file"
            hidden
            accept="image/jpeg,image/png,image/webp"
            multiple
            onChange={(event) => void selectPhotos(event)}
          />
          <div className="community-upload-title">
            <strong>사진</strong>
            <span>{photos.length}/10</span>
          </div>
          <button
            type="button"
            className="community-upload-button"
            disabled={preparing || saving || photos.length >= 10}
            onClick={() => fileInput.current?.click()}
          >
            <Camera size={18} />
            <span>
              {preparing ? "사진을 최적화하고 있어요…" : "음식 사진 추가"}
            </span>
            <small>JPG · PNG · WebP</small>
          </button>
          {photos.length > 0 && (
            <div className="community-photo-strip">
              {photos.map((photo, index) => (
                <div className="community-compose-photo" key={photo.preview}>
                  <img src={photo.preview} alt={`선택한 사진 ${index + 1}`} />
                  <span>{index + 1}</span>
                  <div>
                    <button
                      type="button"
                      aria-label={`${index + 1}번째 사진 앞으로`}
                      disabled={index === 0 || saving}
                      onClick={() => movePhoto(index, -1)}
                    >
                      ←
                    </button>
                    <button
                      type="button"
                      aria-label={`${index + 1}번째 사진 뒤로`}
                      disabled={index === photos.length - 1 || saving}
                      onClick={() => movePhoto(index, 1)}
                    >
                      →
                    </button>
                    <button
                      type="button"
                      aria-label={`${index + 1}번째 사진 삭제`}
                      disabled={saving}
                      onClick={() =>
                        setPhotos((current) => {
                          const removed = current[index];
                          if (removed) URL.revokeObjectURL(removed.preview);
                          return current.filter(
                            (_, currentIndex) => currentIndex !== index,
                          );
                        })
                      }
                    >
                      <X size={14} />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
          {saving && photos.length > 0 && (
            <p className="community-upload-progress" role="status">
              사진 올리는 중 {uploadProgress}/{photos.length}
            </p>
          )}
          <small>
            사진 위치 정보는 업로드하며 제거하고, 한 장당 3MB 이하로 줄여요.
          </small>
        </section>
        {draft.type === "meal" && (
          <label className="community-field">
            <span>
              음식 태그 <small>최대 8개</small>
            </span>
            <input
              value={draft.tags}
              onChange={(event) =>
                onChange({ ...draft, tags: event.target.value.slice(0, 160) })
              }
              placeholder="#마라탕 #혼밥"
            />
            <small>태그는 공백이나 쉼표로 나눠 적어 주세요.</small>
          </label>
        )}
        <label className="community-field">
          <span>
            내용 <small>{draft.body.length}/1000</small>
          </span>
          <textarea
            required
            rows={3}
            maxLength={1000}
            value={draft.body}
            onChange={(event) =>
              onChange({ ...draft, body: event.target.value })
            }
            placeholder={categories[draft.type].prompt}
          />
        </label>
        <div className="community-post-scope">
          <label className="community-field">
            <span>공개 범위</span>
            <select
              value={draft.visibility}
              onChange={(event) =>
                onChange({
                  ...draft,
                  visibility:
                    event.target.value === "community"
                      ? "community"
                      : "private",
                })
              }
            >
              <option value="private">나만 보기</option>
              <option value="community">커뮤니티 공유</option>
            </select>
          </label>
          {draft.visibility === "community" && (
            <small>
              로그인한 잇픽 멤버에게 보여요. 학교·연락처·현재 위치는 게시하지
              마세요.
            </small>
          )}
        </div>
        {error && (
          <p className="community-error" role="alert">
            {error}
          </p>
        )}
        <footer className="community-dialog-actions">
          <button
            type="button"
            className="community-button"
            onClick={onClose}
            disabled={saving || preparing}
          >
            닫기
          </button>
          <button
            type="submit"
            className="community-button is-primary"
            disabled={
              saving ||
              preparing ||
              !draft.body.trim() ||
              (draft.type === "meal" && !draft.menu.trim())
            }
          >
            <Send size={15} />{" "}
            {saving
              ? photos.length
                ? `게시 중 ${uploadProgress}/${photos.length}`
                : "저장 중…"
              : draft.visibility === "private"
                ? "내 기록에 저장"
                : "게시하기"}
          </button>
        </footer>
      </form>
    </CommunityDialog>
  );
}

function ReportDialog({
  post,
  userId,
  onClose,
  onSent,
}: {
  post: FeedPost | null;
  userId: string;
  onClose: () => void;
  onSent: () => void;
}) {
  const [reason, setReason] = useState("spam");
  const [details, setDetails] = useState("");
  const [sending, setSending] = useState(false);
  const [error, setError] = useState("");
  useEffect(() => {
    if (post) {
      setReason("spam");
      setDetails("");
      setError("");
    }
  }, [post]);
  if (!post) return null;
  const reportPost = post;

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (sending) return;
    setSending(true);
    setError("");
    try {
      const client = await communityClient();
      const { error: reportError } = await client
        .from("community_reports")
        .insert({
          reporter_id: userId,
          post_id: reportPost.id,
          reason,
          details: details.trim(),
        });
      if (reportError) throw reportError;
      onSent();
    } catch {
      setError("신고를 접수하지 못했어요. 잠시 후 다시 시도해 주세요.");
    } finally {
      setSending(false);
    }
  }

  return (
    <CommunityDialog title="게시물 신고" locked={sending} onClose={onClose}>
      <form className="community-form" onSubmit={(event) => void submit(event)}>
        <p className="community-report-context">
          이 게시물은 운영자에게만 전달돼요. 신고한 사람의 닉네임은 게시자에게
          공개되지 않아요.
        </p>
        <label className="community-field">
          <span>신고 사유</span>
          <select
            value={reason}
            onChange={(event) => setReason(event.target.value)}
          >
            <option value="spam">스팸 또는 광고</option>
            <option value="harassment">괴롭힘 또는 혐오 표현</option>
            <option value="personal_info">개인정보 또는 위치 정보</option>
            <option value="harmful">위험하거나 부적절한 내용</option>
            <option value="other">기타</option>
          </select>
        </label>
        <label className="community-field">
          <span>
            추가 설명 <small>선택</small>
          </span>
          <textarea
            rows={3}
            maxLength={300}
            value={details}
            onChange={(event) => setDetails(event.target.value)}
            placeholder="운영자가 확인하는 데 필요한 내용만 적어 주세요."
          />
        </label>
        {error && (
          <p className="community-error" role="alert">
            {error}
          </p>
        )}
        <footer className="community-dialog-actions">
          <button
            type="button"
            className="community-button"
            disabled={sending}
            onClick={onClose}
          >
            취소
          </button>
          <button
            type="submit"
            className="community-button is-primary"
            disabled={sending}
          >
            {sending ? "접수 중…" : "신고 보내기"}
          </button>
        </footer>
      </form>
    </CommunityDialog>
  );
}

function PostList({
  userId,
  scope,
  category,
  sort,
  search,
  profile,
  onWrite,
  onRecipe,
  onSearch,
  onSocialChange,
}: {
  userId: string;
  scope: "feed" | "mine" | "saved" | "following";
  category: Category;
  sort: "latest" | "popular";
  search: string;
  profile: Profile | null;
  onWrite: () => void;
  onRecipe: (menu: Menu) => void;
  onSearch: (query: string) => void;
  onSocialChange: () => void;
}) {
  const [posts, setPosts] = useState<FeedPost[]>([]);
  const [people, setPeople] = useState<Record<string, Profile>>({});
  const [followedIds, setFollowedIds] = useState<Set<string>>(() => new Set());
  const [followsReady, setFollowsReady] = useState(false);
  const [loading, setLoading] = useState(true);
  const [hasMore, setHasMore] = useState(false);
  const [offset, setOffset] = useState(0);
  const [request, setRequest] = useState(0);
  const [pending, setPending] = useState<string[]>([]);
  const [error, setError] = useState("");
  const [loadError, setLoadError] = useState(false);
  const [commentingOn, setCommentingOn] = useState<FeedPost | null>(null);
  const [reporting, setReporting] = useState<FeedPost | null>(null);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setLoadError(false);
    void communityClient()
      .then((client) =>
        loadFeedPage(client, userId, scope, category, offset, sort, search),
      )
      .then((page) => {
        if (!active) return;
        setPosts((existing) => {
          if (!offset) return page.items;
          const merged = new Map(existing.map((post) => [post.id, post]));
          for (const post of page.items) merged.set(post.id, post);
          return Array.from(merged.values());
        });
        setPeople((existing) => ({
          ...existing,
          ...Object.fromEntries(
            page.profiles.map((person) => [person.user_id, person]),
          ),
        }));
        setHasMore(page.hasMore);
      })
      .catch(() => {
        if (active) setLoadError(true);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [userId, scope, category, offset, request, sort, search]);

  useEffect(() => {
    let active = true;
    setFollowsReady(false);
    void communityClient()
      .then(async (client) => {
        const { data, error: queryError } = await client
          .from("community_follows")
          .select("following_id")
          .eq("follower_id", userId);
        if (queryError) throw queryError;
        if (active) {
          setFollowedIds(
            new Set((data ?? []).map((row) => row.following_id as string)),
          );
          setFollowsReady(true);
        }
      })
      .catch(() => {
        if (active) setFollowsReady(true);
      });
    return () => {
      active = false;
    };
  }, [userId]);

  async function changePost(
    post: FeedPost,
    action: "like" | "save" | "delete",
  ) {
    if (pending.includes(post.id)) return;
    if (action === "delete" && !window.confirm("이 게시글을 삭제할까요?"))
      return;
    setPending((ids) => [...ids, post.id]);
    setError("");
    try {
      const client = await communityClient();
      if (action === "delete") {
        const { data: photos, error: photoError } = await client
          .from("community_post_images")
          .select("storage_path")
          .eq("post_id", post.id);
        if (photoError) throw photoError;
        const { data, error: deleteError } = await client
          .from("community_posts")
          .delete()
          .eq("id", post.id)
          .eq("user_id", userId)
          .select("id")
          .single();
        if (deleteError || !data) throw deleteError ?? new Error();
        const paths = (photos ?? []).map(
          (photo) => photo.storage_path as string,
        );
        if (paths.length)
          await client.storage
            .from(postMediaBucket)
            .remove(paths)
            .catch(() => {});
        setPosts((items) => items.filter((item) => item.id !== post.id));
        setOffset(0);
        setRequest((value) => value + 1);
        return;
      }
      const previous = posts.find((item) => item.id === post.id) ?? post;
      if (action === "like") {
        setPosts((items) =>
          items.map((item) =>
            item.id === post.id
              ? {
                  ...item,
                  liked: !previous.liked,
                  likeCount: Math.max(
                    0,
                    item.likeCount + (previous.liked ? -1 : 1),
                  ),
                }
              : item,
          ),
        );
        const likes = client.from("community_likes");
        const { error: likeError } = previous.liked
          ? await likes.delete().eq("post_id", post.id).eq("user_id", userId)
          : await likes.insert({ post_id: post.id, user_id: userId });
        if (likeError && (previous.liked || likeError.code !== "23505"))
          throw likeError;
      } else {
        setPosts((items) =>
          items.map((item) =>
            item.id === post.id ? { ...item, saved: !previous.saved } : item,
          ),
        );
        const saves = client.from("community_saves");
        const { error: saveError } = previous.saved
          ? await saves.delete().eq("post_id", post.id).eq("user_id", userId)
          : await saves.insert({ post_id: post.id, user_id: userId });
        if (saveError && (previous.saved || saveError.code !== "23505"))
          throw saveError;
      }
    } catch {
      if (action === "like")
        setPosts((items) =>
          items.map((item) =>
            item.id === post.id
              ? { ...item, liked: post.liked, likeCount: post.likeCount }
              : item,
          ),
        );
      if (action === "save")
        setPosts((items) =>
          items.map((item) =>
            item.id === post.id ? { ...item, saved: post.saved } : item,
          ),
        );
      setError(
        action === "delete"
          ? "게시글을 삭제하지 못했어요."
          : action === "like"
            ? "좋아요를 저장하지 못했어요."
            : "저장 목록을 업데이트하지 못했어요.",
      );
    } finally {
      setPending((ids) => ids.filter((id) => id !== post.id));
    }
  }

  return (
    <div className="community-post-list" aria-busy={loading}>
      {error && (
        <p className="community-error" role="alert">
          {error}
        </p>
      )}
      {posts.map((post) => {
        const author =
          post.user_id === userId
            ? (profile ?? people[post.user_id])
            : people[post.user_id];
        const { label, icon: Icon } = categories[post.post_type];
        const relatedRecipe =
          post.menu_name && menuByName.get(post.menu_name.replaceAll(" ", ""));
        return (
          <article className="community-post" key={post.id}>
            <header className="community-post-header">
              <div className="community-byline">
                <Avatar profile={author} />
                <div>
                  <strong>{author?.nickname ?? "잇픽 멤버"}</strong>
                  <time dateTime={post.created_at}>
                    {postDate.format(new Date(post.created_at))}
                  </time>
                </div>
                {post.user_id !== userId && (
                  <FollowButton
                    userId={userId}
                    targetId={post.user_id}
                    initialFollowing={followedIds.has(post.user_id)}
                    ready={followsReady}
                    onChange={(following) => {
                      setFollowedIds((previous) => {
                        const next = new Set(previous);
                        if (following) next.add(post.user_id);
                        else next.delete(post.user_id);
                        return next;
                      });
                      onSocialChange();
                      if (scope === "following" && !following)
                        setPosts((items) =>
                          items.filter((item) => item.user_id !== post.user_id),
                        );
                    }}
                  />
                )}
              </div>
              <span className={`community-post-type type-${post.post_type}`}>
                <Icon size={14} /> {label}
              </span>
              {post.visibility === "community" && post.user_id !== userId && (
                <details className="community-post-menu">
                  <summary aria-label="게시글 메뉴">
                    <MoreHorizontal size={19} />
                  </summary>
                  <div>
                    <button type="button" onClick={() => setReporting(post)}>
                      게시물 신고
                    </button>
                    <button
                      type="button"
                      onClick={async () => {
                        if (
                          !window.confirm(
                            "이 멤버를 차단할까요? 피드에서 서로의 게시물이 숨겨져요.",
                          )
                        )
                          return;
                        try {
                          const client = await communityClient();
                          const { error: blockError } = await client
                            .from("community_blocks")
                            .insert({
                              blocker_id: userId,
                              blocked_id: post.user_id,
                            });
                          if (blockError && blockError.code !== "23505")
                            throw blockError;
                          setPosts((items) =>
                            items.filter(
                              (item) => item.user_id !== post.user_id,
                            ),
                          );
                          setError("");
                        } catch {
                          setError("차단을 저장하지 못했어요.");
                        }
                      }}
                    >
                      멤버 차단
                    </button>
                  </div>
                </details>
              )}
            </header>
            {post.menu_name && <h3>{post.menu_name}</h3>}
            {(post.rating !== null ||
              post.price !== null ||
              post.food_category ||
              post.spice_level !== null ||
              post.want_again) && (
              <div className="community-review-meta">
                {post.rating !== null && (
                  <span
                    className="community-rating"
                    aria-label={`맛 ${post.rating}점`}
                  >
                    ★ {post.rating.toFixed(1)}
                  </span>
                )}
                {post.food_category && <span>{post.food_category}</span>}
                {post.price !== null && (
                  <span>{post.price.toLocaleString("ko-KR")}원</span>
                )}
                {post.spice_level !== null && (
                  <span>매운맛 {post.spice_level}단계</span>
                )}
                {post.want_again && (
                  <span className="community-want-again">다시 먹고 싶어요</span>
                )}
              </div>
            )}
            <p className="community-post-body">{post.body}</p>
            <PostPhotoGallery
              postId={post.id}
              images={post.images}
              menuName={post.menu_name}
            />
            {post.hashtags?.length > 0 && (
              <div className="community-post-tags">
                {post.hashtags.map((tag) => (
                  <button
                    key={tag}
                    type="button"
                    onClick={() => onSearch(`#${tag}`)}
                  >
                    #{tag}
                  </button>
                ))}
              </div>
            )}
            {relatedRecipe && (
              <button
                className="community-post-recipe"
                type="button"
                onClick={() => onRecipe(relatedRecipe)}
              >
                <img src={relatedRecipe.image} alt="" loading="lazy" />
                <span>
                  관련 레시피 <ArrowUpRight size={16} />
                </span>
              </button>
            )}
            <footer className="community-post-footer">
              {post.visibility === "community" ? (
                <>
                  <button
                    type="button"
                    className="community-reaction"
                    aria-label={`좋아요 ${post.likeCount}개`}
                    aria-pressed={post.liked}
                    disabled={pending.includes(post.id)}
                    onClick={() => void changePost(post, "like")}
                  >
                    <Heart
                      size={19}
                      fill={post.liked ? "currentColor" : "none"}
                    />{" "}
                    {post.likeCount}
                  </button>
                  <button
                    type="button"
                    className="community-reaction"
                    aria-label={`댓글 ${post.comment_count}개`}
                    onClick={() => setCommentingOn(post)}
                  >
                    <MessageCircle size={18} /> {post.comment_count}
                  </button>
                  <button
                    type="button"
                    className={`community-reaction community-save${post.saved ? " is-saved" : ""}`}
                    aria-label={post.saved ? "저장 취소" : "게시글 저장"}
                    aria-pressed={post.saved}
                    disabled={pending.includes(post.id)}
                    onClick={() => void changePost(post, "save")}
                  >
                    <Bookmark
                      size={18}
                      fill={post.saved ? "currentColor" : "none"}
                    />
                  </button>
                </>
              ) : (
                <span className="community-private">
                  <LockKeyhole size={15} /> 나만 보기
                </span>
              )}
              {post.user_id === userId && (
                <button
                  type="button"
                  className="community-icon community-delete"
                  aria-label="게시글 삭제"
                  disabled={pending.includes(post.id)}
                  onClick={() => void changePost(post, "delete")}
                >
                  <Trash2 size={16} />
                </button>
              )}
            </footer>
          </article>
        );
      })}
      {loadError && (
        <div className="community-empty" role="alert">
          <p>글을 불러오지 못했어요.</p>
          <button
            type="button"
            className="community-button"
            onClick={() => setRequest((value) => value + 1)}
          >
            <RefreshCw size={15} /> 다시 시도
          </button>
        </div>
      )}
      {loading && !posts.length && (
        <p className="community-empty" role="status">
          게시글을 불러오는 중이에요.
        </p>
      )}
      {!loading && !loadError && !posts.length && (
        <div className="community-empty">
          <MessageCircle size={25} />
          <h3>
            {search
              ? `“${search}” 검색 결과가 없어요`
              : category !== "all"
                ? "이 종류의 글이 아직 없어요"
                : scope === "mine"
                  ? "아직 내 기록이 없어요"
                  : scope === "saved"
                    ? "저장한 글이 아직 없어요"
                    : scope === "following"
                      ? "팔로잉한 멤버의 새 글이 없어요"
                      : "아직 공유된 글이 없어요"}
          </h3>
          <button
            type="button"
            className="community-button"
            onClick={() => (search ? onSearch("") : onWrite())}
          >
            {search ? <X size={16} /> : <Plus size={16} />}{" "}
            {search ? "검색 지우기" : "글쓰기"}
          </button>
        </div>
      )}
      {posts.length > 0 && hasMore && !loadError && (
        <button
          className="community-button community-more"
          type="button"
          disabled={loading}
          onClick={() => setOffset((value) => value + feedPageSize)}
        >
          {loading ? "불러오는 중…" : "게시글 더 보기"}
        </button>
      )}
      <CommentSheet
        open={Boolean(commentingOn)}
        post={commentingOn}
        userId={userId}
        onClose={() => setCommentingOn(null)}
        onCommented={(postId, delta) => {
          setPosts((items) =>
            items.map((item) =>
              item.id === postId
                ? {
                    ...item,
                    comment_count: Math.max(0, item.comment_count + delta),
                  }
                : item,
            ),
          );
        }}
      />
      <ReportDialog
        post={reporting}
        userId={userId}
        onClose={() => setReporting(null)}
        onSent={() => {
          setReporting(null);
          setError("신고를 접수했어요. 운영자가 확인할게요.");
        }}
      />
    </div>
  );
}

function FollowButton({
  userId,
  targetId,
  initialFollowing,
  ready,
  onChange,
}: {
  userId: string;
  targetId: string;
  initialFollowing: boolean;
  ready: boolean;
  onChange: (following: boolean) => void;
}) {
  const [following, setFollowing] = useState(initialFollowing);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(false);
  useEffect(() => {
    setFollowing(initialFollowing);
    setError(false);
  }, [initialFollowing, targetId]);
  async function toggle() {
    if (busy) return;
    const previous = following;
    setBusy(true);
    setError(false);
    setFollowing(!previous);
    try {
      const client = await communityClient();
      const { error: followError } = previous
        ? await client
            .from("community_follows")
            .delete()
            .eq("follower_id", userId)
            .eq("following_id", targetId)
        : await client
            .from("community_follows")
            .insert({ follower_id: userId, following_id: targetId });
      if (followError && (previous || followError.code !== "23505"))
        throw followError;
      onChange(!previous);
    } catch {
      setFollowing(previous);
      setError(true);
    } finally {
      setBusy(false);
    }
  }
  return (
    <button
      type="button"
      className={`community-follow-button${following ? " is-following" : ""}`}
      aria-pressed={following}
      aria-label={
        error ? "팔로우 저장 실패" : following ? "팔로우 취소" : "팔로우"
      }
      disabled={busy || !ready}
      onClick={() => void toggle()}
    >
      {error ? "다시 시도" : following ? "팔로잉" : "팔로우"}
    </button>
  );
}

type NotificationRow = {
  id: string;
  recipient_id: string;
  actor_id: string;
  notification_type: "like" | "comment" | "reply" | "follow";
  post_id: string | null;
  comment_id: string | null;
  created_at: string;
  read_at: string | null;
};

function NotificationsPanel({
  userId,
  onCountChange,
  onFeed,
}: {
  userId: string;
  onCountChange: (count: number) => void;
  onFeed: () => void;
}) {
  const [rows, setRows] = useState<NotificationRow[]>([]);
  const [profiles, setProfiles] = useState<Record<string, Profile>>({});
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [revision, setRevision] = useState(0);
  useEffect(() => {
    let active = true;
    setLoading(true);
    void communityClient()
      .then(async (client) => {
        const { data, error: queryError } = await client
          .from("community_notifications")
          .select(
            "id,recipient_id,actor_id,notification_type,post_id,comment_id,created_at,read_at",
          )
          .eq("recipient_id", userId)
          .order("created_at", { ascending: false })
          .range(0, 39);
        if (queryError) throw queryError;
        const next = (data ?? []) as NotificationRow[];
        const ids = [...new Set(next.map((row) => row.actor_id))];
        const people = ids.length
          ? await client
              .from("community_profiles")
              .select(profileColumns)
              .in("user_id", ids)
          : { data: [], error: null };
        if (people.error) throw people.error;
        if (!active) return;
        setRows(next);
        setProfiles(
          Object.fromEntries(
            (people.data ?? []).map((profile) => [
              (profile as Profile).user_id,
              profile as Profile,
            ]),
          ),
        );
        onCountChange(next.filter((row) => !row.read_at).length);
      })
      .catch(() => {
        if (active) setError("알림을 불러오지 못했어요.");
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [userId, revision]);

  async function markRead(row: NotificationRow) {
    if (row.read_at) return;
    const readAt = new Date().toISOString();
    setRows((items) =>
      items.map((item) =>
        item.id === row.id ? { ...item, read_at: readAt } : item,
      ),
    );
    onCountChange(Math.max(0, rows.filter((item) => !item.read_at).length - 1));
    try {
      const client = await communityClient();
      const { error: updateError } = await client
        .from("community_notifications")
        .update({ read_at: readAt })
        .eq("id", row.id)
        .eq("recipient_id", userId);
      if (updateError) throw updateError;
    } catch {
      setRows((items) =>
        items.map((item) =>
          item.id === row.id ? { ...item, read_at: null } : item,
        ),
      );
      onCountChange(rows.filter((item) => !item.read_at).length);
      setError("읽음 상태를 저장하지 못했어요.");
    }
  }

  async function markAllRead() {
    const readAt = new Date().toISOString();
    const previous = rows;
    setRows((items) =>
      items.map((item) => ({ ...item, read_at: item.read_at ?? readAt })),
    );
    onCountChange(0);
    try {
      const client = await communityClient();
      const { error: updateError } = await client
        .from("community_notifications")
        .update({ read_at: readAt })
        .eq("recipient_id", userId)
        .is("read_at", null);
      if (updateError) throw updateError;
    } catch {
      setRows(previous);
      onCountChange(previous.filter((item) => !item.read_at).length);
      setError("읽음 상태를 저장하지 못했어요.");
    }
  }

  const textFor = (row: NotificationRow) => {
    const name = profiles[row.actor_id]?.nickname ?? "잇픽 멤버";
    if (row.notification_type === "like")
      return (
        <>
          <strong>{name}</strong>님이 게시물에 좋아요를 눌렀어요.
        </>
      );
    if (row.notification_type === "comment")
      return (
        <>
          <strong>{name}</strong>님이 게시물에 댓글을 남겼어요.
        </>
      );
    if (row.notification_type === "reply")
      return (
        <>
          <strong>{name}</strong>님이 댓글에 답글을 남겼어요.
        </>
      );
    return (
      <>
        <strong>{name}</strong>님이 팔로우했어요.
      </>
    );
  };
  return (
    <section className="community-notification-panel">
      <header className="community-panel-heading">
        <div>
          <span className="eyebrow">내 소식</span>
          <h2>알림</h2>
        </div>
        <div>
          <button
            type="button"
            className="community-text-button"
            onClick={() => setRevision((value) => value + 1)}
          >
            새로고침
          </button>
          {rows.some((row) => !row.read_at) && (
            <button
              type="button"
              className="community-text-button"
              onClick={() => void markAllRead()}
            >
              모두 읽음
            </button>
          )}
        </div>
      </header>
      {error && (
        <p className="community-error" role="alert">
          {error}
        </p>
      )}
      {loading && (
        <p className="community-empty" role="status">
          알림을 불러오는 중이에요.
        </p>
      )}
      {!loading && !rows.length && (
        <div className="community-empty">
          <Bell size={25} />
          <h3>아직 알림이 없어요</h3>
          <p>좋아요, 댓글, 팔로우 소식이 여기에 모여요.</p>
        </div>
      )}
      <div className="community-notification-list">
        {rows.map((row) => (
          <article
            key={row.id}
            className={`community-notification${row.read_at ? " is-read" : " is-unread"}`}
          >
            <Avatar profile={profiles[row.actor_id]} />
            <div>
              <p>{textFor(row)}</p>
              <time dateTime={row.created_at}>
                {postDate.format(new Date(row.created_at))}
              </time>
              {(row.post_id || row.notification_type === "follow") && (
                <button
                  type="button"
                  onClick={() => {
                    void markRead(row);
                    onFeed();
                  }}
                >
                  피드 보기
                </button>
              )}
            </div>
            <button
              className="community-notification-read"
              type="button"
              aria-label={row.read_at ? "읽음" : "읽음으로 표시"}
              onClick={() => void markRead(row)}
            >
              {row.read_at ? <Check size={15} /> : <span />}
            </button>
          </article>
        ))}
      </div>
    </section>
  );
}

function BlockedMembersPanel({ userId }: { userId: string }) {
  const [rows, setRows] = useState<
    Array<{ blocked_id: string; profile?: Profile }>
  >([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [revision, setRevision] = useState(0);
  useEffect(() => {
    let active = true;
    setLoading(true);
    void communityClient()
      .then(async (client) => {
        const { data, error: queryError } = await client
          .from("community_blocks")
          .select("blocked_id")
          .eq("blocker_id", userId)
          .order("created_at", { ascending: false });
        if (queryError) throw queryError;
        const ids = (data ?? []).map((row) => row.blocked_id as string);
        const people = ids.length
          ? await client
              .from("community_profiles")
              .select(profileColumns)
              .in("user_id", ids)
          : { data: [], error: null };
        if (people.error) throw people.error;
        const profilesById = Object.fromEntries(
          (people.data ?? []).map((profile) => [
            (profile as Profile).user_id,
            profile as Profile,
          ]),
        );
        if (active)
          setRows(
            ids.map((blocked_id) => ({
              blocked_id,
              profile: profilesById[blocked_id],
            })),
          );
      })
      .catch(() => {
        if (active) setError("차단 목록을 불러오지 못했어요.");
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [userId, revision]);
  async function unblock(id: string) {
    try {
      const client = await communityClient();
      const { error: deleteError } = await client
        .from("community_blocks")
        .delete()
        .eq("blocker_id", userId)
        .eq("blocked_id", id);
      if (deleteError) throw deleteError;
      setRows((items) => items.filter((item) => item.blocked_id !== id));
    } catch {
      setError("차단을 해제하지 못했어요.");
    }
  }
  return (
    <section className="community-blocked-panel">
      <header className="community-panel-heading">
        <div>
          <span className="eyebrow">안전한 공간</span>
          <h2>차단한 멤버</h2>
        </div>
        <button
          type="button"
          className="community-icon"
          aria-label="차단 목록 새로고침"
          onClick={() => setRevision((value) => value + 1)}
        >
          <RefreshCw size={17} />
        </button>
      </header>
      <p className="community-panel-note">
        차단한 멤버와는 서로의 게시물과 프로필이 보이지 않아요.
      </p>
      {error && (
        <p className="community-error" role="alert">
          {error}
        </p>
      )}
      {loading && (
        <p className="community-empty" role="status">
          차단 목록을 불러오는 중이에요.
        </p>
      )}
      {!loading && !rows.length && (
        <div className="community-empty">
          <UsersRound size={24} />
          <h3>차단한 멤버가 없어요</h3>
        </div>
      )}
      {rows.map((row) => (
        <article className="community-blocked-row" key={row.blocked_id}>
          <Avatar profile={row.profile} />
          <strong>{row.profile?.nickname ?? "잇픽 멤버"}</strong>
          <button
            type="button"
            className="community-button"
            onClick={() => void unblock(row.blocked_id)}
          >
            차단 해제
          </button>
        </article>
      ))}
    </section>
  );
}

export default function Community({
  userId,
  panel,
  onPanelChange,
  onLogin,
  onRecipe,
}: {
  userId: string | null;
  panel: CommunityPanel;
  onPanelChange: (value: CommunityPanel) => void;
  onLogin: () => void;
  onRecipe: (menu: Menu) => void;
}) {
  const [profile, setProfile] = useState<Profile | null>(null);
  const [profileState, setProfileState] = useState<
    "loading" | "ready" | "error"
  >("loading");
  const [profileRequest, retryProfile] = useState(0);
  const [dialog, setDialog] = useState<"profile" | "compose" | null>(null);
  const [afterProfile, setAfterProfile] = useState(false);
  const [category, setCategory] = useState<Category>("all");
  const [draft, setDraft] = useState(emptyDraft);
  const [revision, setRevision] = useState(0);
  const [message, setMessage] = useState("");
  const [searchInput, setSearchInput] = useState("");
  const [searchQuery, setSearchQuery] = useState("");
  const [unreadCount, setUnreadCount] = useState(0);
  const [profileStats, setProfileStats] = useState({
    posts: 0,
    followers: 0,
    following: 0,
  });
  const searchRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const timer = window.setTimeout(
      () => setSearchQuery(searchInput.trim()),
      280,
    );
    return () => window.clearTimeout(timer);
  }, [searchInput]);

  useEffect(() => {
    if (!userId) return;
    let active = true;
    setProfileState("loading");
    void communityClient()
      .then(async (client) => {
        const { data, error } = await client
          .from("community_profiles")
          .select(profileColumns)
          .eq("user_id", userId)
          .maybeSingle();
        if (error) throw error;
        if (active) {
          setProfile(data as Profile | null);
          setProfileState("ready");
        }
      })
      .catch(() => {
        if (active) setProfileState("error");
      });
    return () => {
      active = false;
    };
  }, [userId, profileRequest]);

  useEffect(() => {
    if (!userId) return;
    let active = true;
    void communityClient()
      .then(async (client) => {
        const [posts, followers, following, unread] = await Promise.all([
          client
            .from("community_posts")
            .select("id", { count: "exact", head: true })
            .eq("user_id", userId)
            .eq("visibility", "community"),
          client
            .from("community_follows")
            .select("follower_id", { count: "exact", head: true })
            .eq("following_id", userId),
          client
            .from("community_follows")
            .select("following_id", { count: "exact", head: true })
            .eq("follower_id", userId),
          client
            .from("community_notifications")
            .select("id", { count: "exact", head: true })
            .eq("recipient_id", userId)
            .is("read_at", null),
        ]);
        if (posts.error || followers.error || following.error || unread.error)
          throw (
            posts.error ?? followers.error ?? following.error ?? unread.error
          );
        if (!active) return;
        setProfileStats({
          posts: posts.count ?? 0,
          followers: followers.count ?? 0,
          following: following.count ?? 0,
        });
        setUnreadCount(unread.count ?? 0);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [userId, revision]);

  function openWrite(type?: PostType) {
    if (profileState !== "ready") return;
    if (type) setDraft((value) => ({ ...value, type }));
    setAfterProfile(!profile);
    setDialog(profile ? "compose" : "profile");
  }

  function editProfile() {
    setAfterProfile(false);
    setDialog("profile");
  }

  function switchPanel(value: CommunityPanel) {
    setCategory("all");
    setMessage("");
    onPanelChange(value);
  }

  function searchFor(value: string) {
    setSearchInput(value);
    setSearchQuery(value.trim());
    switchPanel("feed");
  }

  const navigation = (
    <nav className="community-navigation" aria-label="커뮤니티 메뉴">
      <button
        type="button"
        aria-current={panel === "feed" ? "page" : undefined}
        onClick={() => switchPanel("feed")}
      >
        <UsersRound size={19} /> 최신 피드
      </button>
      <button
        type="button"
        aria-current={panel === "popular" ? "page" : undefined}
        onClick={() => switchPanel("popular")}
      >
        <Heart size={19} /> 인기 게시물
      </button>
      <button
        type="button"
        aria-current={panel === "following" ? "page" : undefined}
        onClick={() => switchPanel("following")}
      >
        <UsersRound size={19} /> 팔로잉
      </button>
      <button
        type="button"
        aria-current={panel === "saved" ? "page" : undefined}
        onClick={() => switchPanel("saved")}
      >
        <Bookmark size={19} /> 저장됨
      </button>
      <button
        type="button"
        aria-current={panel === "mine" ? "page" : undefined}
        onClick={() => switchPanel("mine")}
      >
        <BookOpen size={19} /> 내 기록
      </button>
      <button
        type="button"
        aria-current={panel === "notifications" ? "page" : undefined}
        onClick={() => switchPanel("notifications")}
      >
        <Bell size={19} /> 알림{" "}
        {unreadCount > 0 && (
          <span className="community-nav-badge">
            {unreadCount > 99 ? "99+" : unreadCount}
          </span>
        )}
      </button>
      <button
        type="button"
        aria-current={panel === "profile" ? "page" : undefined}
        onClick={() => switchPanel("profile")}
      >
        <UserRound size={19} /> 내 프로필
      </button>
      <button
        type="button"
        aria-current={panel === "blocked" ? "page" : undefined}
        onClick={() => switchPanel("blocked")}
      >
        <LockKeyhole size={19} /> 차단 관리
      </button>
    </nav>
  );

  const profileCard = (
    <div className="community-profile-card">
      <Avatar large profile={profile} />
      <h2>{profile?.nickname ?? "내 프로필"}</h2>
      {profile?.bio && <p>{profile.bio}</p>}
      {profile && (
        <div className="community-profile-stats">
          <span>
            <strong>{profileStats.posts}</strong>
            <small>게시물</small>
          </span>
          <span>
            <strong>{profileStats.followers}</strong>
            <small>팔로워</small>
          </span>
          <span>
            <strong>{profileStats.following}</strong>
            <small>팔로잉</small>
          </span>
        </div>
      )}
      {profileState === "loading" && <small>불러오는 중…</small>}
      {profileState === "error" ? (
        <button
          type="button"
          className="community-button"
          onClick={() => retryProfile((value) => value + 1)}
        >
          프로필 다시 불러오기
        </button>
      ) : (
        <button
          type="button"
          className="community-button"
          disabled={profileState !== "ready"}
          onClick={editProfile}
        >
          <Pencil size={15} /> {profile ? "프로필 편집" : "프로필 만들기"}
        </button>
      )}
    </div>
  );

  const recipes = recipePicks.length > 0 && (
    <aside className="community-recipe-card" aria-label="메뉴 추천">
      <h2>오늘 뭐 먹지?</h2>
      <div className="community-recipe-grid">
        {recipePicks.map((menu) => (
          <button key={menu.id} type="button" onClick={() => onRecipe(menu)}>
            <img src={menu.image} alt="" loading="lazy" />
            <span>
              <strong>{menu.name}</strong>
              <small>
                {menu.category} · {menu.minutes}분
              </small>
            </span>
            <ArrowUpRight size={16} />
          </button>
        ))}
      </div>
    </aside>
  );

  if (!userId) {
    return (
      <section className="community-page community-guest">
        <div className="community-guest-card">
          <UsersRound size={27} />
          <h1>잇픽 커뮤니티</h1>
          <p>오늘 먹은 메뉴, 식단, 일상을 기록하고 나눠 보세요.</p>
          <button
            className="community-button is-primary"
            type="button"
            onClick={onLogin}
          >
            Google로 계속하기
          </button>
        </div>
        {recipes}
      </section>
    );
  }

  return (
    <section className="community-page">
      <header className="community-page-header">
        <div className="community-brand-lockup">
          <span className="community-brand-mark">
            <Utensils size={18} />
          </span>
          <div>
            <span className="community-eyebrow">PYEONTEM TABLE</span>
            <h1>잇픽 커뮤니티</h1>
          </div>
        </div>
        <div className="community-header-actions">
          <label className="community-search">
            <Search size={18} />
            <input
              ref={searchRef}
              type="search"
              value={searchInput}
              maxLength={48}
              onChange={(event) => setSearchInput(event.target.value)}
              onKeyDown={(event) => {
                if (event.key === "Enter") searchFor(searchInput);
              }}
              placeholder="음식, 기록, #태그 검색"
              aria-label="커뮤니티 검색"
            />
            <kbd>↵</kbd>
          </label>
          <button
            className="community-button is-primary community-compose-top"
            type="button"
            disabled={profileState !== "ready"}
            onClick={() => openWrite()}
          >
            <Plus size={19} /> 글쓰기
          </button>
        </div>
      </header>
      <div className="community-mobile-recipes">{recipes}</div>
      <div className="community-layout">
        <aside className="community-sidebar">
          {navigation}
          <section className="community-quick-post" aria-label="기록 바로 쓰기">
            <h2>기록 바로 쓰기</h2>
            {types.map((type) => {
              const { icon: Icon, label } = categories[type];
              return (
                <button
                  key={type}
                  type="button"
                  disabled={profileState !== "ready"}
                  onClick={() => openWrite(type)}
                >
                  <Icon size={18} /> {label} <Plus size={15} />
                </button>
              );
            })}
          </section>
        </aside>
        <section
          className="community-main"
          aria-label={panel === "profile" ? "내 프로필" : "게시글"}
        >
          {message && (
            <p className="community-status" role="status">
              <Check size={16} /> {message}
            </p>
          )}
          {profileState === "error" && panel !== "profile" && (
            <button
              type="button"
              className="community-button community-more"
              onClick={() => retryProfile((value) => value + 1)}
            >
              <RefreshCw size={16} /> 프로필 다시 불러오기
            </button>
          )}
          {panel === "profile" ? (
            <div className="community-profile-view">
              {profileCard}
              <header className="community-feed-header">
                <div>
                  <span className="community-eyebrow">YOUR TABLE</span>
                  <h2>내 기록</h2>
                </div>
                <button
                  type="button"
                  className="community-icon"
                  aria-label="내 기록 새로고침"
                  onClick={() => setRevision((value) => value + 1)}
                >
                  <RefreshCw size={18} />
                </button>
              </header>
              <PostList
                key={`profile-${revision}`}
                userId={userId}
                scope="mine"
                category="all"
                sort="latest"
                search=""
                profile={profile}
                onWrite={() => openWrite()}
                onRecipe={onRecipe}
                onSearch={searchFor}
                onSocialChange={() => setRevision((value) => value + 1)}
              />
            </div>
          ) : panel === "notifications" ? (
            <NotificationsPanel
              userId={userId}
              onCountChange={setUnreadCount}
              onFeed={() => switchPanel("feed")}
            />
          ) : panel === "blocked" ? (
            <BlockedMembersPanel userId={userId} />
          ) : (
            <>
              <header className="community-feed-header">
                <div>
                  <span className="community-eyebrow">
                    {panel === "popular"
                      ? "COMMUNITY PICKS"
                      : panel === "following"
                        ? "YOUR PEOPLE"
                        : panel === "saved"
                          ? "COLLECTION"
                          : "FROM THE TABLE"}
                  </span>
                  <h2>
                    {panel === "popular"
                      ? "오늘 인기 있는 이야기"
                      : panel === "following"
                        ? "팔로잉 피드"
                        : panel === "saved"
                          ? "저장한 기록"
                          : panel === "mine"
                            ? "내 기록"
                            : "오늘의 피드"}
                  </h2>
                </div>
                <button
                  type="button"
                  className="community-icon"
                  aria-label="게시글 새로고침"
                  onClick={() => setRevision((value) => value + 1)}
                >
                  <RefreshCw size={18} />
                </button>
              </header>
              <div
                className="community-chips community-filters"
                role="group"
                aria-label="게시글 종류 필터"
              >
                <button
                  type="button"
                  aria-pressed={category === "all"}
                  onClick={() => setCategory("all")}
                >
                  전체
                </button>
                {types.map((type) => {
                  const Icon = categories[type].icon;
                  return (
                    <button
                      key={type}
                      type="button"
                      aria-pressed={category === type}
                      onClick={() => setCategory(type)}
                    >
                      <Icon size={15} /> {categories[type].label}
                    </button>
                  );
                })}
              </div>
              <PostList
                key={`${panel}-${category}-${searchQuery}-${revision}`}
                userId={userId}
                scope={
                  panel === "mine"
                    ? "mine"
                    : panel === "saved"
                      ? "saved"
                      : panel === "following"
                        ? "following"
                        : "feed"
                }
                category={category}
                sort={panel === "popular" ? "popular" : "latest"}
                search={searchQuery}
                profile={profile}
                onWrite={() => openWrite()}
                onRecipe={onRecipe}
                onSearch={searchFor}
                onSocialChange={() => setRevision((value) => value + 1)}
              />
            </>
          )}
        </section>
        <div className="community-right">
          {panel !== "profile" && profileCard}
          {recipes}
        </div>
      </div>
      <nav className="community-mobile-nav" aria-label="모바일 커뮤니티 메뉴">
        <button
          type="button"
          aria-current={panel === "feed" ? "page" : undefined}
          onClick={() => switchPanel("feed")}
        >
          <UsersRound size={20} />
          <span>피드</span>
        </button>
        <button
          type="button"
          aria-label="검색"
          onClick={() => {
            searchRef.current?.focus();
            searchRef.current?.scrollIntoView({
              behavior: "smooth",
              block: "center",
            });
          }}
        >
          <Search size={20} />
          <span>검색</span>
        </button>
        <button
          type="button"
          className="community-mobile-create"
          aria-label="새 글 쓰기"
          disabled={profileState !== "ready"}
          onClick={() => openWrite()}
        >
          <Plus size={23} />
        </button>
        <button
          type="button"
          aria-current={panel === "saved" ? "page" : undefined}
          onClick={() => switchPanel("saved")}
        >
          <Bookmark size={20} />
          <span>저장</span>
        </button>
        <button
          type="button"
          aria-current={panel === "profile" ? "page" : undefined}
          onClick={() => switchPanel("profile")}
        >
          <UserRound size={20} />
          <span>내 공간</span>
        </button>
      </nav>
      {dialog === "profile" && (
        <ProfileEditor
          profile={profile}
          userId={userId}
          onClose={() => setDialog(null)}
          onSave={(saved) => {
            setProfile(saved);
            setRevision((value) => value + 1);
            setMessage("프로필을 저장했어요.");
            setDialog(afterProfile ? "compose" : null);
          }}
        />
      )}
      {dialog === "compose" && profile && (
        <Composer
          profile={profile}
          draft={draft}
          onChange={setDraft}
          onClose={() => setDialog(null)}
          onPublish={(visibility) => {
            switchPanel(visibility === "community" ? "feed" : "mine");
            setMessage(
              visibility === "community"
                ? "글을 게시했어요."
                : "나만 보는 기록으로 저장했어요.",
            );
            setDraft(emptyDraft);
            setDialog(null);
            setRevision((value) => value + 1);
          }}
        />
      )}
    </section>
  );
}
