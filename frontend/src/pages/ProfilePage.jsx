import { useEffect, useMemo, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { useSelector } from "react-redux";
import moment from "moment";
import {
  BiArrowBack,
  BiCalendar,
  BiCheck,
  BiCog,
  BiLink,
  BiLinkExternal,
} from "react-icons/bi";
import { usePostsHook } from "../hooks/usePosts";
import axios, { getApiErrorMessage } from "../api/axios";
import MainLayout from "../layouts/MainLayout";
import ImageGrid from "../components/ImageGrid";
import { isSafeExternalUrl } from "../utils/postTaxonomy";

const ProfilePage = () => {
  const { id } = useParams();
  const { currentUser } = useSelector((state) => state.user);
  const viewer = currentUser?.data;
  const [profileUser, setProfileUser] = useState(null);
  const { fetchPostsByUserID, userPosts, loading: postsLoading } = usePostsHook({
    autoFetch: false,
  });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    let active = true;

    const fetchUserByID = async () => {
      setLoading(true);
      setError("");
      try {
        const response = await axios.get(`/users/${id}`);
        if (active) {
          setProfileUser(response.data?.data || null);
        }
      } catch (err) {
        if (active) {
          setError(getApiErrorMessage(err, "Failed to load profile."));
          setProfileUser(null);
        }
      } finally {
        if (active) {
          setLoading(false);
        }
      }
    };

    if (id) {
      fetchUserByID();
      fetchPostsByUserID(id, { publicOnly: true });
    }

    return () => {
      active = false;
    };
  }, [id, fetchPostsByUserID]);

  const publishedPosts = useMemo(
    () =>
      (userPosts || []).filter(
        (post) => post?.approve === "approved" && post?.status === "active"
      ),
    [userPosts]
  );

  const creatorCategories = useMemo(() => {
    const counts = new Map();
    for (const post of publishedPosts) {
      const cat = post.category || "Other";
      counts.set(cat, (counts.get(cat) || 0) + 1);
    }
    return Array.from(counts.entries())
      .sort((a, b) => b[1] - a[1])
      .map(([name]) => name);
  }, [publishedPosts]);

  const creatorPortfolioUrl = useMemo(() => {
    const match = publishedPosts.find((p) => isSafeExternalUrl(p?.portfolio_url));
    return match ? match.portfolio_url : "";
  }, [publishedPosts]);

  const isOwnProfile = Boolean(viewer?._id && profileUser?._id && viewer._id === profileUser._id);

  const handleCopyProfileLink = async () => {
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(window.location.href);
        setCopied(true);
        window.setTimeout(() => setCopied(false), 2000);
      }
    } catch {
      // Ignore clipboard failures in restricted environments
    }
  };

  return (
    <MainLayout>
      <div className="space-y-8">
        {/* Quiet Back Link */}
        <div>
          <Link
            to="/"
            className="inline-flex items-center gap-1.5 text-xs font-medium text-zinc-500 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-zinc-100 transition"
          >
            <BiArrowBack className="text-sm" />
            <span>Back to Explore</span>
          </Link>
        </div>

        {loading ? (
          <div className="space-y-8">
            <div className="rounded-3xl border border-zinc-200/80 dark:border-zinc-800 bg-white dark:bg-[#121217] overflow-hidden">
              <div className="h-24 bg-zinc-100 dark:bg-zinc-900 animate-pulse" />
              <div className="p-6 sm:p-8 flex flex-col sm:flex-row sm:items-end justify-between gap-4 -mt-12">
                <div className="flex items-end gap-4">
                  <div className="h-24 w-24 rounded-full bg-zinc-200 dark:bg-zinc-800 ring-4 ring-white dark:ring-[#121217] animate-pulse" />
                  <div className="space-y-2 pb-1">
                    <div className="h-6 w-40 rounded-lg bg-zinc-200 dark:bg-zinc-800 animate-pulse" />
                    <div className="h-3.5 w-28 rounded-lg bg-zinc-200/70 dark:bg-zinc-800/70 animate-pulse" />
                  </div>
                </div>
              </div>
            </div>
            <div className="columns-2 sm:columns-3 lg:columns-4 gap-5 space-y-5">
              {[220, 280, 210, 260].map((height, idx) => (
                <div
                  key={idx}
                  style={{ height }}
                  className="masonry-item rounded-2xl bg-zinc-200/60 dark:bg-zinc-800/60 animate-pulse"
                />
              ))}
            </div>
          </div>
        ) : error || !profileUser ? (
          <div className="rounded-3xl border border-zinc-200/80 dark:border-zinc-800 bg-white dark:bg-[#121217] p-12 text-center space-y-3">
            <p className="text-sm font-medium text-rose-600 dark:text-rose-400">
              {error || "Creator profile not found."}
            </p>
            <Link
              to="/"
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full text-xs font-semibold bg-zinc-900 text-white dark:bg-white dark:text-zinc-900 hover:opacity-90 transition"
            >
              Return to Explore
            </Link>
          </div>
        ) : (
          <>
            {/* Refined Editorial Creator Header */}
            <section className="rounded-3xl border border-zinc-200/80 dark:border-zinc-800/90 bg-white dark:bg-[#121217] overflow-hidden">
              <div className="h-24 sm:h-28 bg-gradient-to-r from-rose-50 via-pink-50/70 to-zinc-100/80 dark:from-rose-950/30 dark:via-pink-950/20 dark:to-zinc-900/60 border-b border-zinc-200/50 dark:border-zinc-800/60" />

              <div className="px-6 sm:px-8 pb-7">
                <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-5 -mt-12">
                  <div className="flex flex-col sm:flex-row sm:items-end gap-4">
                    {profileUser.profile_image ? (
                      <img
                        src={profileUser.profile_image}
                        alt={profileUser.name || "Creator"}
                        className="w-24 h-24 rounded-full object-cover ring-4 ring-white dark:ring-[#121217] bg-zinc-100 dark:bg-zinc-900 shrink-0 shadow-sm"
                      />
                    ) : (
                      <div className="w-24 h-24 rounded-full bg-gradient-to-tr from-rose-500 to-pink-500 text-white text-2xl font-bold flex items-center justify-center ring-4 ring-white dark:ring-[#121217] shrink-0 shadow-sm">
                        {(profileUser.name || "C")[0].toUpperCase()}
                      </div>
                    )}

                    <div className="space-y-1.5 pb-0.5">
                      <div className="flex flex-wrap items-center gap-2">
                        <h1 className="text-2xl sm:text-3xl font-semibold tracking-tight text-zinc-900 dark:text-zinc-50">
                          {profileUser.name}
                        </h1>
                        <span className="px-2.5 py-0.5 rounded-full text-[11px] font-medium bg-pink-500/10 text-pink-600 dark:text-pink-400">
                          {profileUser.role === "Admin" ? "Curator" : "Creator"}
                        </span>
                      </div>

                      <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-zinc-500 dark:text-zinc-400">
                        <span className="tabular-nums">
                          <strong className="font-semibold text-zinc-800 dark:text-zinc-200">
                            {publishedPosts.length}
                          </strong>{" "}
                          {publishedPosts.length === 1 ? "photo" : "photos"}
                        </span>
                        {creatorCategories.length > 0 && (
                          <>
                            <span className="text-zinc-300 dark:text-zinc-700">&middot;</span>
                            <span className="tabular-nums">
                              <strong className="font-semibold text-zinc-800 dark:text-zinc-200">
                                {creatorCategories.length}
                              </strong>{" "}
                              {creatorCategories.length === 1 ? "category" : "categories"}
                            </span>
                          </>
                        )}
                        {profileUser.createdAt && (
                          <>
                            <span className="text-zinc-300 dark:text-zinc-700">&middot;</span>
                            <span className="inline-flex items-center gap-1">
                              <BiCalendar className="text-zinc-400" />
                              Joined {moment(profileUser.createdAt).format("MMM YYYY")}
                            </span>
                          </>
                        )}
                      </div>
                    </div>
                  </div>

                  {/* Clean Action Pills */}
                  <div className="flex flex-wrap items-center gap-2">
                    {creatorPortfolioUrl && (
                      <a
                        href={creatorPortfolioUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full text-xs font-medium bg-pink-500/10 text-pink-700 dark:text-pink-300 hover:bg-pink-500/20 transition"
                      >
                        <span>Portfolio</span>
                        <BiLinkExternal className="text-xs" />
                      </a>
                    )}

                    <button
                      type="button"
                      onClick={handleCopyProfileLink}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full text-xs font-medium bg-zinc-100/90 dark:bg-zinc-800/80 text-zinc-700 dark:text-zinc-200 hover:bg-zinc-200/80 dark:hover:bg-zinc-800 transition"
                    >
                      {copied ? (
                        <>
                          <BiCheck className="text-sm text-emerald-500" />
                          <span>Link Copied</span>
                        </>
                      ) : (
                        <>
                          <BiLink className="text-sm" />
                          <span>Copy Link</span>
                        </>
                      )}
                    </button>

                    {isOwnProfile && (
                      <Link
                        to="/account"
                        className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full text-xs font-semibold bg-zinc-900 text-white dark:bg-white dark:text-zinc-900 hover:opacity-90 transition"
                      >
                        <BiCog className="text-sm" />
                        <span>Manage Studio</span>
                      </Link>
                    )}
                  </div>
                </div>

                {creatorCategories.length > 0 && (
                  <div className="mt-5 pt-4 border-t border-zinc-100 dark:border-zinc-800/80 flex flex-wrap items-center gap-1.5">
                    <span className="text-[11px] font-medium text-zinc-400 dark:text-zinc-500 mr-1">
                      Focus:
                    </span>
                    {creatorCategories.slice(0, 6).map((cat) => (
                      <span
                        key={cat}
                        className="px-2.5 py-0.5 rounded-full text-[11px] font-medium bg-zinc-100 dark:bg-zinc-800/70 text-zinc-600 dark:text-zinc-300"
                      >
                        {cat}
                      </span>
                    ))}
                  </div>
                )}
              </div>
            </section>

            {/* Creator's Published Gallery */}
            <section className="space-y-5">
              <div className="flex items-center justify-between">
                <h2 className="text-base font-semibold tracking-tight text-zinc-900 dark:text-zinc-100">
                  Published Work
                </h2>
              </div>

              {postsLoading && userPosts.length === 0 ? (
                <div className="columns-2 sm:columns-3 lg:columns-4 gap-5 space-y-5">
                  {[220, 280, 210, 260].map((height, idx) => (
                    <div
                      key={idx}
                      style={{ height }}
                      className="masonry-item rounded-2xl bg-zinc-200/60 dark:bg-zinc-800/60 animate-pulse"
                    />
                  ))}
                </div>
              ) : (
                <ImageGrid
                  posts={publishedPosts}
                  hideCreatorOnCard
                  emptyTitle="No published photos yet"
                  emptyDescription={`Approved photos shared by ${profileUser.name || "this creator"} will appear here.`}
                />
              )}
            </section>
          </>
        )}
      </div>
    </MainLayout>
  );
};

export default ProfilePage;
