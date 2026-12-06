import { useMemo } from "react";
import { Link } from "react-router-dom";
import { useSelector } from "react-redux";
import { BiHeart, BiPlus, BiRefresh } from "react-icons/bi";
import ImageGrid from "../components/ImageGrid";
import { usePostsHook } from "../hooks/usePosts";
import MainLayout from "../layouts/MainLayout";

const HomePage = () => {
  const { currentUser } = useSelector((state) => state.user);
  const user = currentUser?.data;
  const { posts, loading, loadingMore, error, meta, hasMore, fetchPosts, loadMore } =
    usePostsHook({ autoFetch: true, publicOnly: true, limit: 24 });

  const creatorCount = useMemo(() => {
    const ids = new Set();
    for (const post of posts) {
      const id =
        typeof post?.user_id === "object" ? post.user_id?._id : post?.user_id;
      if (id) ids.add(id);
    }
    return ids.size;
  }, [posts]);

  const totalPhotos = meta?.total ?? posts.length;

  return (
    <MainLayout page="home">
      <div className="space-y-8">
        {/* Clean Editorial Intro Header */}
        <section className="flex flex-col md:flex-row md:items-end justify-between gap-5 pb-6 border-b border-zinc-200/70 dark:border-zinc-800/80">
          <div className="space-y-2 max-w-2xl">
            <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-pink-600 dark:text-pink-400">
              Curated Gallery
            </p>
            <h1 className="text-3xl sm:text-4xl font-semibold tracking-tight text-zinc-900 dark:text-zinc-50 leading-[1.12]">
              Visual calm, shared by creators.
            </h1>
            <p className="text-sm text-zinc-500 dark:text-zinc-400 leading-relaxed">
              Explore minimalist photography, editorial studies, and everyday frames curated by the Picture Pink community.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            {!loading && !error && totalPhotos > 0 && (
              <div className="hidden sm:flex items-center gap-2 pr-2 text-xs text-zinc-400 dark:text-zinc-500 tabular-nums">
                <span>
                  <strong className="font-semibold text-zinc-700 dark:text-zinc-300">
                    {totalPhotos}
                  </strong>{" "}
                  {totalPhotos === 1 ? "photo" : "photos"}
                </span>
                {creatorCount > 0 && (
                  <>
                    <span>&middot;</span>
                    <span>
                      <strong className="font-semibold text-zinc-700 dark:text-zinc-300">
                        {creatorCount}
                      </strong>{" "}
                      {creatorCount === 1 ? "creator" : "creators"}
                    </span>
                  </>
                )}
              </div>
            )}

            {user ? (
              <>
                <Link
                  to="/favourite"
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full text-xs font-medium bg-white dark:bg-[#121217] border border-zinc-200/90 dark:border-zinc-800 text-zinc-700 dark:text-zinc-200 hover:border-zinc-300 dark:hover:border-zinc-700 transition"
                >
                  <BiHeart className="text-sm text-rose-500" />
                  <span>Saved</span>
                </Link>
                <Link
                  to="/create-post"
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full text-xs font-semibold bg-gradient-to-r from-rose-500 to-pink-600 text-white shadow-sm hover:opacity-95 transition"
                >
                  <BiPlus className="text-base" />
                  <span>Upload Photo</span>
                </Link>
              </>
            ) : (
              <Link
                to="/signup"
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full text-xs font-semibold bg-gradient-to-r from-rose-500 to-pink-600 text-white shadow-sm hover:opacity-95 transition"
              >
                <BiPlus className="text-base" />
                <span>Share Your Work</span>
              </Link>
            )}
          </div>
        </section>

        {/* Gallery Feed */}
        {loading ? (
          <div className="space-y-6">
            <div className="flex items-center justify-between gap-3">
              <div className="h-10 w-full max-w-md rounded-full bg-zinc-200/70 dark:bg-zinc-800/70 animate-pulse" />
              <div className="hidden sm:flex gap-2">
                <div className="h-9 w-20 rounded-full bg-zinc-200/70 dark:bg-zinc-800/70 animate-pulse" />
                <div className="h-9 w-20 rounded-full bg-zinc-200/70 dark:bg-zinc-800/70 animate-pulse" />
              </div>
            </div>
            <div className="columns-2 sm:columns-3 lg:columns-4 gap-5 space-y-5">
              {[240, 310, 210, 280, 260, 200, 290, 250].map((height, idx) => (
                <div
                  key={idx}
                  style={{ height }}
                  className="masonry-item rounded-2xl bg-zinc-200/60 dark:bg-zinc-800/60 animate-pulse"
                />
              ))}
            </div>
          </div>
        ) : error ? (
          <div className="rounded-3xl border border-rose-200/80 dark:border-rose-900/50 bg-rose-50/50 dark:bg-rose-950/20 p-10 text-center space-y-3">
            <p className="text-sm font-medium text-rose-600 dark:text-rose-400">
              {error}
            </p>
            <button
              type="button"
              onClick={() => fetchPosts()}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full text-xs font-semibold bg-white dark:bg-[#121217] border border-zinc-200 dark:border-zinc-800 text-zinc-700 dark:text-zinc-200 hover:border-zinc-300 transition"
            >
              <BiRefresh className="text-sm" />
              <span>Try Again</span>
            </button>
          </div>
        ) : (
          <ImageGrid
            posts={posts}
            hasMore={hasMore}
            loadingMore={loadingMore}
            onLoadMore={loadMore}
            enableDeepLink
            emptyTitle="No photos in the gallery yet"
            emptyDescription="Be the first to share a photograph with the community."
          />
        )}
      </div>
    </MainLayout>
  );
};

export default HomePage;
