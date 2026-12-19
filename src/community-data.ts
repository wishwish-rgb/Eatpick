import type { SupabaseClient } from "@supabase/supabase-js";

export type PostType = "meal" | "diet" | "daily";
export type Visibility = "private" | "community";
export type AvatarStyle = "peach" | "sage" | "sky" | "lavender" | "butter";

export type Profile = {
  user_id: string;
  nickname: string;
  bio: string;
  avatar_style: AvatarStyle;
  avatar_path: string | null;
};

export type Post = {
  id: string;
  user_id: string;
  post_type: PostType;
  menu_name: string | null;
  body: string;
  visibility: Visibility;
  food_category: string | null;
  price: number | null;
  rating: number | null;
  spice_level: number | null;
  want_again: boolean | null;
  hashtags: string[];
  like_count: number;
  comment_count: number;
  created_at: string;
};

export type PostImage = {
  id: string;
  storage_path: string;
  position: number;
};

export type FeedPost = Post & {
  likeCount: number;
  liked: boolean;
  saved: boolean;
  images: PostImage[];
};
type PostRow = Post & {
  reactions: { count: number }[];
  my_reactions: { user_id: string }[];
  my_saves: { user_id: string }[];
  images: PostImage[];
};

export const avatarBucket = "community-avatars";
export const postMediaBucket = "community-post-media";
export const profileColumns = "user_id,nickname,bio,avatar_style,avatar_path";
export const postColumns =
  "id,user_id,post_type,menu_name,body,visibility,food_category,price,rating,spice_level,want_again,hashtags,like_count,comment_count,created_at";
export const feedPageSize = 16;

export async function loadFeedPage(
  client: SupabaseClient,
  userId: string,
  scope: "feed" | "mine" | "saved" | "following",
  category: PostType | "all",
  offset: number,
  sort: "latest" | "popular" = "latest",
  search = "",
) {
  let savedOrder: string[] = [];
  const posts = client
    .from("community_posts")
    .select(
      `${postColumns},reactions:community_likes(count),my_reactions:community_likes(user_id),my_saves:community_saves(user_id),images:community_post_images(id,storage_path,position)`,
    )
    .eq("my_reactions.user_id", userId)
    .eq("my_saves.user_id", userId);
  if (scope === "mine") posts.eq("user_id", userId);
  else if (scope !== "saved") posts.eq("visibility", "community");
  if (scope === "following") {
    const { data: follows, error: followsError } = await client
      .from("community_follows")
      .select("following_id")
      .eq("follower_id", userId);
    if (followsError) throw followsError;
    const ids = (follows ?? []).map((row) => row.following_id as string);
    if (!ids.length) return { items: [], profiles: [], hasMore: false };
    posts.in("user_id", ids);
  }
  if (scope === "saved") {
    const { data: savedRows, error: savedError } = await client
      .from("community_saves")
      .select("post_id")
      .eq("user_id", userId)
      .order("saved_at", { ascending: false })
      .range(offset, offset + feedPageSize);
    if (savedError) throw savedError;
    const ids = (savedRows ?? []).map((row) => row.post_id as string);
    if (!ids.length) return { items: [], profiles: [], hasMore: false };
    savedOrder = ids;
    posts.in("id", ids);
  }
  if (category !== "all") posts.eq("post_type", category);
  const safeSearch = search
    .trim()
    .slice(0, 48)
    .replace(/[^\p{L}\p{N}\s#_-]/gu, "")
    .trim();
  if (safeSearch) {
    if (safeSearch.startsWith("#")) {
      posts.contains("hashtags", [safeSearch.slice(1)]);
    } else {
      const phrase = `%${safeSearch}%`;
      posts.or(`menu_name.ilike.${phrase},body.ilike.${phrase}`);
    }
  }

  let query = posts
    .order(sort === "popular" ? "like_count" : "created_at", {
      ascending: false,
    })
    .order("created_at", { ascending: false })
    .order("id", { ascending: false })
    .range(
      scope === "saved" ? 0 : offset,
      scope === "saved" ? feedPageSize : offset + feedPageSize,
    );
  const { data, error } = await query;
  if (error) throw error;
  const rows = (data ?? []) as PostRow[];
  const items = rows
    .slice(0, feedPageSize)
    .map(({ reactions, my_reactions, my_saves, ...post }) => ({
      ...post,
      likeCount: reactions?.[0]?.count ?? 0,
      liked: Boolean(my_reactions?.length),
      saved: Boolean(my_saves?.length),
      images: (post.images ?? []).sort((a, b) => a.position - b.position),
    }));
  if (scope === "saved") {
    const order = new Map(savedOrder.map((id, index) => [id, index]));
    items.sort(
      (a, b) => (order.get(a.id) ?? Infinity) - (order.get(b.id) ?? Infinity),
    );
  }
  const ids = [...new Set(items.map((post) => post.user_id))];
  if (!ids.length) return { items, profiles: [] as Profile[], hasMore: false };

  const cards = await client
    .from("community_profiles")
    .select(profileColumns)
    .in("user_id", ids);
  if (cards.error) throw cards.error;
  return {
    items,
    profiles: (cards.data ?? []) as Profile[],
    hasMore: rows.length > feedPageSize,
  };
}

export async function prepareAvatar(file: File): Promise<Blob> {
  if (
    !["image/jpeg", "image/png", "image/webp"].includes(file.type) ||
    file.size > 12 * 1024 * 1024
  ) {
    throw new Error("12MB 이하의 JPG, PNG, WebP 사진을 선택해 주세요.");
  }
  const source = URL.createObjectURL(file);
  try {
    const image = new Image();
    image.src = source;
    await image.decode().catch(() => {
      throw new Error("사진을 열 수 없어요. 다른 파일을 선택해 주세요.");
    });
    const side = Math.min(image.naturalWidth, image.naturalHeight);
    if (!side) throw new Error("사진을 열 수 없어요.");
    const canvas = document.createElement("canvas");
    canvas.width = canvas.height = Math.min(side, 512);
    const context = canvas.getContext("2d");
    if (!context) throw new Error("사진을 처리하지 못했어요.");
    context.fillStyle = "#fff";
    context.fillRect(0, 0, canvas.width, canvas.height);
    context.drawImage(
      image,
      (image.naturalWidth - side) / 2,
      (image.naturalHeight - side) / 2,
      side,
      side,
      0,
      0,
      canvas.width,
      canvas.height,
    );
    return await new Promise<Blob>((resolve, reject) => {
      canvas.toBlob(
        (blob) => {
          if (blob && blob.size <= 524288) resolve(blob);
          else reject(new Error("사진을 처리하지 못했어요."));
        },
        "image/jpeg",
        0.85,
      );
    });
  } finally {
    URL.revokeObjectURL(source);
  }
}

export async function preparePostImage(file: File): Promise<Blob> {
  if (
    !["image/jpeg", "image/png", "image/webp"].includes(file.type) ||
    file.size > 12 * 1024 * 1024
  ) {
    throw new Error("12MB 이하의 JPG, PNG, WebP 사진만 올릴 수 있어요.");
  }
  const source = URL.createObjectURL(file);
  try {
    const image = new Image();
    image.src = source;
    await image.decode().catch(() => {
      throw new Error("사진을 열 수 없어요. 다른 파일을 선택해 주세요.");
    });
    const ratio = Math.min(
      1,
      1600 / Math.max(image.naturalWidth, image.naturalHeight),
    );
    const canvas = document.createElement("canvas");
    canvas.width = Math.max(1, Math.round(image.naturalWidth * ratio));
    canvas.height = Math.max(1, Math.round(image.naturalHeight * ratio));
    const context = canvas.getContext("2d");
    if (!context) throw new Error("사진을 처리하지 못했어요.");
    context.drawImage(image, 0, 0, canvas.width, canvas.height);
    const encode = (quality: number) =>
      new Promise<Blob>((resolve, reject) => {
        canvas.toBlob(
          (blob) =>
            blob
              ? resolve(blob)
              : reject(new Error("사진을 처리하지 못했어요.")),
          "image/jpeg",
          quality,
        );
      });
    let output = await encode(0.84);
    if (output.size > 2_900_000) output = await encode(0.66);
    if (output.size > 2_900_000)
      throw new Error("사진 용량이 커요. 더 작은 사진을 선택해 주세요.");
    return output;
  } finally {
    URL.revokeObjectURL(source);
  }
}
