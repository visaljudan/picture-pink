import ImageGrid from "../components/ImageGrid";
import { usePostsHook } from "../hooks/usePosts";
import MainLayout from "../layouts/MainLayout";

const HomePage = () => {
  const { posts, loading, error } = usePostsHook();

  return (
    <MainLayout page="home">
      <div className="space-y-6">
        <div className="space-y-1">
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-zinc-900 dark:text-zinc-100">
            Explore Gallery
          </h1>
          <p className="text-sm text-zinc-500 dark:text-zinc-400">
            Curated photography &amp; visual inspiration shared by the Picture Pink community.
          </p>
        </div>

        {loading ? (
          <div className="columns-2 sm:columns-3 lg:columns-4 gap-4 space-y-4">
            {[220, 280, 200, 260, 240, 190, 270, 230].map((height, idx) => (
              <div
                key={idx}
                style={{ height }}
                className="masonry-item rounded-2xl bg-zinc-200/70 dark:bg-zinc-800/70 animate-pulse"
              />
            ))}
          </div>
        ) : error ? (
          <div className="rounded-2xl border border-rose-200 dark:border-rose-900/60 bg-rose-50/70 dark:bg-rose-950/30 p-6 text-center text-sm text-rose-600 dark:text-rose-400">
            {error}
          </div>
        ) : (
          <ImageGrid posts={posts} />
        )}
      </div>
    </MainLayout>
  );
};

export default HomePage;
