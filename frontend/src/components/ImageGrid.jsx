import { memo, useCallback, useEffect, useMemo, useState } from "react";
import {
  BiCalendar,
  BiCamera,
  BiImage,
  BiLinkExternal,
  BiSearch,
  BiShare,
  BiX,
} from "react-icons/bi";
import { FaHeart, FaRegHeart, FaTimes } from "react-icons/fa";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import moment from "moment";
import { useSelector } from "react-redux";
import axios, { getApiErrorMessage } from "../api/axios";
import { useSavesHook } from "../hooks/useSave";
import { useCategoriesHook } from "../hooks/useCategories";
import { useBodyScrollLock } from "../hooks/useBodyScrollLock";
import { filterPosts } from "../utils/filters";
import { isSafeExternalUrl } from "../utils/postTaxonomy";

const GalleryCard = memo(function GalleryCard({
  image,
  isSaved,
  isPending,
  hideCreator = false,
  onSelect,
  onToggleSave,
}) {
  const [imgFailed, setImgFailed] = useState(false);
  const categoryLabel = image.category || "Other";

  return (
    <article
      onClick={() => onSelect(image)}
      className="masonry-item group relative rounded-2xl overflow-hidden bg-zinc-100 dark:bg-zinc-900 ring-1 ring-black/[0.04] dark:ring-white/[0.06] hover:shadow-xl hover:shadow-black/10 dark:hover:shadow-black/40 transition-all duration-300 cursor-pointer"
    >
      {imgFailed ? (
        <div className="h-56 w-full flex flex-col items-center justify-center gap-1.5 text-zinc-400 dark:text-zinc-600 p-4">
          <BiImage className="text-3xl" />
          <span className="text-xs text-center line-clamp-1">{image.title}</span>
        </div>
      ) : (
        <img
          src={image.image}
          alt={image.title}
          loading="lazy"
          decoding="async"
          onError={() => setImgFailed(true)}
          className="w-full h-auto object-cover block transition-transform duration-500 ease-out group-hover:scale-[1.03]"
        />
      )}

      {/* Subtle Hover Overlay */}
      <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-black/10 to-black/15 opacity-0 group-hover:opacity-100 transition-opacity duration-200 p-3.5 flex flex-col justify-between">
        <div className="flex items-start justify-between gap-2">
          <span className="px-2.5 py-1 rounded-full text-[11px] font-medium bg-black/40 backdrop-blur-md text-white/95 tracking-wide">
            {categoryLabel}
          </span>
          <button
            type="button"
            aria-label={isSaved ? "Remove from favourites" : "Save to favourites"}
            disabled={isPending}
            onClick={(e) => onToggleSave(image, e)}
            className={`h-8 w-8 rounded-full backdrop-blur-md flex items-center justify-center text-xs transition disabled:opacity-60 ${
              isSaved
                ? "bg-rose-500 text-white shadow-sm"
                : "bg-black/40 text-white hover:bg-rose-500"
            }`}
          >
            {isSaved ? <FaHeart /> : <FaRegHeart />}
          </button>
        </div>

        <div className="text-white space-y-1">
          <p className="text-sm font-semibold leading-snug line-clamp-1">
            {image.title}
          </p>
          {!hideCreator && (
            <div className="flex items-center gap-1.5">
              {image.user_id?.profile_image ? (
                <img
                  src={image.user_id.profile_image}
                  alt={image.user_id?.name || "Creator"}
                  className="h-4 w-4 rounded-full object-cover ring-1 ring-white/40 shrink-0"
                />
              ) : (
                <span className="h-4 w-4 rounded-full bg-white/25 text-[9px] font-bold flex items-center justify-center shrink-0">
                  {(image.user_id?.name || "C")[0].toUpperCase()}
                </span>
              )}
              <p className="text-xs text-white/80 line-clamp-1">
                {image.user_id?.name || "Creator"}
              </p>
            </div>
          )}
        </div>
      </div>

      {/* Persistent quiet saved indicator when not hovered */}
      {isSaved && (
        <span className="group-hover:hidden absolute top-3 right-3 h-7 w-7 rounded-full bg-black/45 backdrop-blur-md text-rose-400 text-[11px] flex items-center justify-center">
          <FaHeart />
        </span>
      )}
    </article>
  );
});

const ImageGrid = ({
  posts = [],
  hasMore = false,
  loadingMore = false,
  onLoadMore = null,
  enableDeepLink = false,
  hideCreatorOnCard = false,
  emptyTitle = "No photos found",
  emptyDescription = "Try clearing your search or choosing another category.",
}) => {
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const [selectedPostId, setSelectedPostId] = useState(null);
  const [deepLinkedPost, setDeepLinkedPost] = useState(null);
  const { currentUser } = useSelector((state) => state.user);
  const user = currentUser?.data;
  const { fetchSavesByUserID, userSaves, setUserSaves } = useSavesHook();
  const { categoryNames } = useCategoriesHook();
  const [searchText, setSearchText] = useState("");
  const [selectedDate, setSelectedDate] = useState("");
  const [showDatePicker, setShowDatePicker] = useState(false);
  const [selectedCategory, setSelectedCategory] = useState("All");
  const [selectedTag, setSelectedTag] = useState("");
  const [onlySaved, setOnlySaved] = useState(false);
  const [pendingSaveIds, setPendingSaveIds] = useState(() => new Set());
  const [feedback, setFeedback] = useState("");

  useEffect(() => {
    if (selectedCategory !== "All" && !categoryNames.includes(selectedCategory)) {
      setSelectedCategory("All");
    }
  }, [categoryNames, selectedCategory]);

  const savedPostIdSet = useMemo(() => {
    const set = new Set();
    for (const save of userSaves || []) {
      const id =
        typeof save?.post_id === "object" ? save.post_id?._id : save?.post_id;
      if (id) set.add(id);
    }
    return set;
  }, [userSaves]);

  const approvedPosts = useMemo(() => {
    const base = filterPosts(posts, {
      searchText,
      selectedDate,
      categoryFilter: selectedCategory,
      tagFilter: selectedTag,
      statusFilter: "active",
      approveFilter: "approved",
    });
    if (!onlySaved) return base;
    return base.filter((post) => savedPostIdSet.has(post._id));
  }, [
    posts,
    searchText,
    selectedDate,
    selectedCategory,
    selectedTag,
    onlySaved,
    savedPostIdSet,
  ]);

  const selectedImage = useMemo(() => {
    if (!selectedPostId) return null;
    const liveMatch = approvedPosts.find((post) => post._id === selectedPostId);
    if (liveMatch) return liveMatch;
    if (deepLinkedPost && deepLinkedPost._id === selectedPostId) {
      return deepLinkedPost;
    }
    return null;
  }, [selectedPostId, approvedPosts, deepLinkedPost]);

  useBodyScrollLock(Boolean(selectedImage));

  const deepLinkParam = enableDeepLink ? searchParams.get("post") : null;
  useEffect(() => {
    if (!deepLinkParam) return undefined;

    setSelectedPostId(deepLinkParam);
    const alreadyLoaded = posts.some(
      (p) =>
        p._id === deepLinkParam &&
        p.approve === "approved" &&
        p.status === "active"
    );
    if (alreadyLoaded) {
      setDeepLinkedPost(null);
      return undefined;
    }

    let active = true;
    axios
      .get(`/posts/${deepLinkParam}`)
      .then((res) => {
        if (active && res.data?.data) {
          setDeepLinkedPost(res.data.data);
        }
      })
      .catch(() => {
        if (active) {
          setDeepLinkedPost(null);
          setSelectedPostId(null);
        }
      });

    return () => {
      active = false;
    };
  }, [deepLinkParam, posts]);

  const handleImageClick = useCallback(
    (image) => {
      setFeedback("");
      setSelectedPostId(image._id);
      if (enableDeepLink) {
        const next = new URLSearchParams(searchParams);
        next.set("post", image._id);
        setSearchParams(next, { replace: true });
      }
    },
    [enableDeepLink, searchParams, setSearchParams]
  );

  const handleCloseModal = useCallback(() => {
    setSelectedPostId(null);
    setDeepLinkedPost(null);
    setFeedback("");
    if (enableDeepLink && searchParams.has("post")) {
      const next = new URLSearchParams(searchParams);
      next.delete("post");
      setSearchParams(next, { replace: true });
    }
  }, [enableDeepLink, searchParams, setSearchParams]);

  // Allow closing lightbox via Escape key
  useEffect(() => {
    if (!selectedImage) return undefined;
    const onKeyDown = (e) => {
      if (e.key === "Escape") {
        handleCloseModal();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [selectedImage, handleCloseModal]);

  const toggleSavePost = useCallback(
    async (postObj, e) => {
      e?.stopPropagation?.();
      e?.preventDefault?.();

      const postId = typeof postObj === "string" ? postObj : postObj?._id;

      if (!user?._id) {
        handleCloseModal();
        navigate("/signin");
        return;
      }

      if (!postId || pendingSaveIds.has(postId)) return;

      const wasSaved = savedPostIdSet.has(postId);
      const previousSaves = userSaves;

      setPendingSaveIds((prev) => new Set(prev).add(postId));
      setFeedback("");
      setUserSaves((prev) => {
        const list = Array.isArray(prev) ? prev : [];
        if (wasSaved) {
          return list.filter((s) => {
            const id =
              typeof s?.post_id === "object" ? s.post_id?._id : s?.post_id;
            return id !== postId;
          });
        }
        return [
          {
            _id: `temp-${postId}`,
            user_id: user,
            post_id: typeof postObj === "object" ? postObj : { _id: postId },
            createdAt: new Date().toISOString(),
          },
          ...list,
        ];
      });

      try {
        const response = await axios.post("/saves", {
          user_id: user._id,
          post_id: postId,
        });
        const savedRecord = response.data?.data;
        if (response.status === 201 && savedRecord?._id) {
          setUserSaves((prev) =>
            (Array.isArray(prev) ? prev : []).map((item) =>
              item._id === `temp-${postId}` ? savedRecord : item
            )
          );
        }
      } catch (err) {
        setUserSaves(previousSaves);
        setFeedback(getApiErrorMessage(err, "Could not update favourite."));
      } finally {
        setPendingSaveIds((prev) => {
          const next = new Set(prev);
          next.delete(postId);
          return next;
        });
      }
    },
    [
      user,
      pendingSaveIds,
      savedPostIdSet,
      userSaves,
      setUserSaves,
      handleCloseModal,
      navigate,
    ]
  );

  const handleShare = async () => {
    if (!selectedImage) return;
    const shareUrl = `${window.location.origin}/?post=${selectedImage._id}`;
    try {
      if (navigator.share) {
        await navigator.share({
          title: selectedImage.title,
          text: selectedImage.description,
          url: shareUrl,
        });
      } else if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(shareUrl);
        setFeedback("Permalink copied to clipboard!");
      }
    } catch {
      // Ignore cancelled share dialog
    }
  };

  useEffect(() => {
    if (user?._id) {
      fetchSavesByUserID(user);
    }
  }, [user, fetchSavesByUserID]);

  const hasFilters = Boolean(
    searchText ||
      selectedDate ||
      onlySaved ||
      selectedCategory !== "All" ||
      selectedTag
  );

  const handleClearFilters = () => {
    setSearchText("");
    setSelectedDate("");
    setShowDatePicker(false);
    setSelectedCategory("All");
    setSelectedTag("");
    setOnlySaved(false);
  };

  const handleTagClickFromModal = useCallback(
    (tag) => {
      setSelectedTag(tag);
      handleCloseModal();
    },
    [handleCloseModal]
  );

  return (
    <div className="w-full space-y-6">
      {/* Minimal Filter & Category Navigation Bar */}
      <div className="space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          {/* Sleek Search Input */}
          <div className="relative flex-1 max-w-md">
            <BiSearch className="absolute left-3.5 top-1/2 -translate-y-1/2 text-zinc-400 text-base pointer-events-none" />
            <input
              type="text"
              aria-label="Search images"
              placeholder="Search photos, tags, or credits..."
              className="w-full pl-10 pr-9 py-2.5 rounded-full text-sm bg-white dark:bg-[#121217] border border-zinc-200/80 dark:border-zinc-800/90 text-zinc-900 dark:text-zinc-100 placeholder-zinc-400 dark:placeholder-zinc-500 focus:outline-none focus:ring-2 focus:ring-pink-500/20 focus:border-pink-400/80 transition"
              value={searchText}
              onChange={(e) => setSearchText(e.target.value)}
            />
            {searchText && (
              <button
                type="button"
                aria-label="Clear search"
                onClick={() => setSearchText("")}
                className="absolute right-3 top-1/2 -translate-y-1/2 h-5 w-5 rounded-full flex items-center justify-center text-zinc-400 hover:text-zinc-700 dark:hover:text-zinc-200 hover:bg-zinc-100 dark:hover:bg-zinc-800 transition"
              >
                <BiX className="text-base" />
              </button>
            )}
          </div>

          {/* Compact Utility Controls */}
          <div className="flex flex-wrap items-center gap-2">
            {showDatePicker || selectedDate ? (
              <div className="inline-flex items-center gap-1 rounded-full bg-white dark:bg-[#121217] border border-zinc-200/80 dark:border-zinc-800/90 pl-3 pr-1.5 py-1">
                <BiCalendar className="text-zinc-400 text-sm shrink-0" />
                <input
                  type="date"
                  aria-label="Filter by date"
                  value={selectedDate}
                  onChange={(e) => setSelectedDate(e.target.value)}
                  className="bg-transparent text-xs font-medium text-zinc-700 dark:text-zinc-200 focus:outline-none py-1"
                />
                <button
                  type="button"
                  aria-label="Close date filter"
                  onClick={() => {
                    setSelectedDate("");
                    setShowDatePicker(false);
                  }}
                  className="h-6 w-6 rounded-full flex items-center justify-center text-zinc-400 hover:text-zinc-700 dark:hover:text-zinc-200 hover:bg-zinc-100 dark:hover:bg-zinc-800 transition"
                >
                  <BiX className="text-base" />
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => setShowDatePicker(true)}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full text-xs font-medium bg-white dark:bg-[#121217] border border-zinc-200/80 dark:border-zinc-800/90 text-zinc-600 dark:text-zinc-300 hover:text-zinc-900 dark:hover:text-zinc-100 hover:border-zinc-300 dark:hover:border-zinc-700 transition"
              >
                <BiCalendar className="text-sm text-zinc-400" />
                <span>Date</span>
              </button>
            )}

            {user && (
              <button
                type="button"
                onClick={() => setOnlySaved((prev) => !prev)}
                className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full text-xs font-medium transition ${
                  onlySaved
                    ? "bg-zinc-900 text-white dark:bg-zinc-100 dark:text-zinc-900"
                    : "bg-white dark:bg-[#121217] border border-zinc-200/80 dark:border-zinc-800/90 text-zinc-600 dark:text-zinc-300 hover:text-zinc-900 dark:hover:text-zinc-100 hover:border-zinc-300 dark:hover:border-zinc-700"
                }`}
              >
                <FaHeart
                  className={`text-[11px] ${
                    onlySaved ? "text-rose-400 dark:text-rose-500" : "text-rose-500"
                  }`}
                />
                <span>Saved</span>
              </button>
            )}

            <span className="text-xs text-zinc-400 dark:text-zinc-500 tabular-nums pl-1">
              {approvedPosts.length}{" "}
              {approvedPosts.length === 1 ? "photo" : "photos"}
            </span>
          </div>
        </div>

        {/* Category Pills + Active Tag Chip */}
        <div className="flex items-center justify-between gap-3">
          <div
            role="tablist"
            aria-label="Filter by category"
            className="flex items-center gap-1.5 overflow-x-auto pb-1 -mx-1 px-1"
          >
            {["All", ...categoryNames].map((cat) => {
              const active = selectedCategory === cat;
              return (
                <button
                  key={cat}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => setSelectedCategory(cat)}
                  className={`shrink-0 px-3.5 py-1.5 rounded-full text-xs font-medium transition ${
                    active
                      ? "bg-zinc-900 text-white dark:bg-white dark:text-zinc-900 shadow-sm"
                      : "text-zinc-600 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-zinc-100 hover:bg-zinc-200/60 dark:hover:bg-zinc-800/70"
                  }`}
                >
                  {cat}
                </button>
              );
            })}
          </div>

          {(selectedTag || hasFilters) && (
            <div className="flex items-center gap-2 shrink-0">
              {selectedTag && (
                <span className="inline-flex items-center gap-1 pl-2.5 pr-1.5 py-1 rounded-full text-xs font-medium bg-pink-500/10 text-pink-600 dark:text-pink-400 border border-pink-500/20">
                  <span>#{selectedTag}</span>
                  <button
                    type="button"
                    aria-label={`Clear tag filter ${selectedTag}`}
                    onClick={() => setSelectedTag("")}
                    className="h-4 w-4 rounded-full flex items-center justify-center hover:bg-pink-500/20 transition"
                  >
                    <BiX className="text-sm" />
                  </button>
                </span>
              )}
              {hasFilters && (
                <button
                  type="button"
                  onClick={handleClearFilters}
                  className="text-xs font-medium text-zinc-400 hover:text-zinc-900 dark:hover:text-zinc-100 transition"
                >
                  Reset
                </button>
              )}
            </div>
          )}
        </div>
      </div>

      {/* Edge-to-Edge Editorial Masonry Grid */}
      {approvedPosts.length === 0 ? (
        <div className="py-20 px-6 text-center rounded-3xl border border-dashed border-zinc-200 dark:border-zinc-800/90 bg-white/60 dark:bg-[#121217]/60 space-y-2.5">
          <div className="mx-auto h-11 w-11 rounded-2xl bg-zinc-100 dark:bg-zinc-800/80 text-zinc-400 flex items-center justify-center text-xl">
            <BiImage />
          </div>
          <p className="text-sm font-semibold text-zinc-800 dark:text-zinc-200">
            {emptyTitle}
          </p>
          <p className="text-xs text-zinc-500 dark:text-zinc-400 max-w-xs mx-auto">
            {hasFilters
              ? "No matches for your current filters. Try resetting to view all photos."
              : emptyDescription}
          </p>
          {hasFilters && (
            <button
              type="button"
              onClick={handleClearFilters}
              className="mt-2 inline-flex items-center px-4 py-1.5 rounded-full text-xs font-medium bg-zinc-900 text-white dark:bg-white dark:text-zinc-900 hover:opacity-90 transition"
            >
              Reset Filters
            </button>
          )}
        </div>
      ) : (
        <div className="columns-2 sm:columns-3 lg:columns-4 gap-5 space-y-5">
          {approvedPosts.map((image) => (
            <GalleryCard
              key={image._id}
              image={image}
              isSaved={savedPostIdSet.has(image._id)}
              isPending={pendingSaveIds.has(image._id)}
              hideCreator={hideCreatorOnCard}
              onSelect={handleImageClick}
              onToggleSave={toggleSavePost}
            />
          ))}
        </div>
      )}

      {hasMore && onLoadMore && (
        <div className="flex justify-center pt-4">
          <button
            type="button"
            disabled={loadingMore}
            onClick={onLoadMore}
            className="px-6 py-2.5 rounded-full border border-zinc-200/90 dark:border-zinc-800 bg-white dark:bg-[#121217] text-xs font-semibold text-zinc-700 dark:text-zinc-200 hover:border-zinc-400 dark:hover:border-zinc-600 transition disabled:opacity-50"
          >
            {loadingMore ? "Loading more..." : "Load More Photos"}
          </button>
        </div>
      )}

      {/* Split Lightbox Modal */}
      {selectedImage && (
        <div
          className="fixed inset-0 bg-black/80 backdrop-blur-sm flex items-center justify-center z-50 p-3 sm:p-6"
          onClick={handleCloseModal}
        >
          <div
            className="bg-white dark:bg-[#121217] border border-zinc-200/80 dark:border-zinc-800 w-full max-w-5xl max-h-[90vh] overflow-y-auto md:overflow-hidden rounded-3xl shadow-2xl grid grid-cols-1 md:grid-cols-12"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Photo Frame */}
            <div className="md:col-span-7 bg-zinc-100 dark:bg-[#09090C] flex items-center justify-center p-4 sm:p-6 md:max-h-[88vh]">
              <img
                src={selectedImage.image}
                alt={selectedImage.title}
                className="max-h-[55vh] md:max-h-[82vh] w-auto max-w-full object-contain rounded-2xl"
              />
            </div>

            {/* Metadata & Actions Panel */}
            <div className="md:col-span-5 p-6 sm:p-7 flex flex-col justify-between gap-6 md:max-h-[88vh] md:overflow-y-auto">
              <div className="space-y-5">
                {/* Creator Header */}
                <div className="flex items-center justify-between gap-3">
                  <div className="flex items-center gap-3 min-w-0">
                    {selectedImage?.user_id?.profile_image ? (
                      <img
                        src={selectedImage.user_id.profile_image}
                        alt={selectedImage.user_id.name || "Creator"}
                        className="h-10 w-10 rounded-full object-cover ring-2 ring-zinc-200/80 dark:ring-zinc-800 shrink-0"
                      />
                    ) : (
                      <div className="h-10 w-10 rounded-full bg-gradient-to-tr from-rose-500 to-pink-400 text-white text-xs font-bold flex items-center justify-center shrink-0">
                        {(selectedImage?.user_id?.name || "U")[0].toUpperCase()}
                      </div>
                    )}
                    <div className="min-w-0">
                      {selectedImage?.user_id?._id ? (
                        <Link
                          to={
                            user?._id !== selectedImage.user_id._id
                              ? `/profile/${selectedImage.user_id._id}`
                              : "/account"
                          }
                          onClick={handleCloseModal}
                          className="block text-sm font-semibold text-zinc-900 dark:text-zinc-100 hover:text-pink-600 dark:hover:text-pink-400 truncate transition"
                        >
                          {selectedImage.user_id.name || "Unknown"}
                        </Link>
                      ) : (
                        <span className="block text-sm font-semibold text-zinc-700 dark:text-zinc-300">
                          Unknown
                        </span>
                      )}
                      <p className="text-xs text-zinc-400 dark:text-zinc-500">
                        {moment(selectedImage.createdAt).format("MMM D, YYYY")}
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    aria-label="Close modal"
                    onClick={handleCloseModal}
                    className="h-8 w-8 rounded-full border border-zinc-200 dark:border-zinc-800 flex items-center justify-center text-zinc-400 hover:text-zinc-900 dark:hover:text-zinc-100 hover:bg-zinc-100 dark:hover:bg-zinc-800 transition shrink-0"
                  >
                    <FaTimes className="text-xs" />
                  </button>
                </div>

                {/* Title, Category & Story */}
                <div className="space-y-3 pt-1 border-t border-zinc-100 dark:border-zinc-800/80">
                  <div className="pt-3 flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        setSelectedCategory(selectedImage.category || "Other");
                        handleCloseModal();
                      }}
                      className="inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-medium bg-pink-500/10 text-pink-600 dark:text-pink-400 hover:bg-pink-500/20 transition"
                    >
                      {selectedImage.category || "Other"}
                    </button>
                  </div>

                  <h3 className="text-xl font-semibold tracking-tight text-zinc-900 dark:text-zinc-100">
                    {selectedImage.title}
                  </h3>
                  <p className="text-sm text-zinc-600 dark:text-zinc-400 leading-relaxed whitespace-pre-line">
                    {selectedImage.description}
                  </p>

                  {Array.isArray(selectedImage.tags) &&
                    selectedImage.tags.length > 0 && (
                      <div className="flex flex-wrap gap-1.5 pt-1">
                        {selectedImage.tags.map((tag) => (
                          <button
                            key={tag}
                            type="button"
                            onClick={() => handleTagClickFromModal(tag)}
                            className="px-2.5 py-1 rounded-full text-xs font-medium bg-zinc-100 dark:bg-zinc-800/80 text-zinc-600 dark:text-zinc-300 hover:bg-pink-500/15 hover:text-pink-600 dark:hover:text-pink-400 transition"
                          >
                            #{tag}
                          </button>
                        ))}
                      </div>
                    )}

                  {selectedImage.credit && (
                    <p className="flex items-center gap-1.5 text-xs text-zinc-500 dark:text-zinc-400 pt-1">
                      <BiCamera className="text-pink-500 shrink-0 text-sm" />
                      <span>{selectedImage.credit}</span>
                    </p>
                  )}

                  {(isSafeExternalUrl(selectedImage.source_url) ||
                    isSafeExternalUrl(selectedImage.portfolio_url)) && (
                    <div className="flex flex-wrap gap-2 pt-2">
                      {isSafeExternalUrl(selectedImage.source_url) && (
                        <a
                          href={selectedImage.source_url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-medium border border-zinc-200/90 dark:border-zinc-800 bg-zinc-50 dark:bg-[#0B0B0F] text-zinc-700 dark:text-zinc-200 hover:border-pink-400 hover:text-pink-600 dark:hover:text-pink-400 transition"
                        >
                          <span>View Source</span>
                          <BiLinkExternal className="text-xs" />
                        </a>
                      )}
                      {isSafeExternalUrl(selectedImage.portfolio_url) && (
                        <a
                          href={selectedImage.portfolio_url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-medium border border-pink-200/80 dark:border-pink-500/30 bg-pink-500/10 text-pink-700 dark:text-pink-300 hover:bg-pink-500/20 transition"
                        >
                          <span>Creator Portfolio</span>
                          <BiLinkExternal className="text-xs" />
                        </a>
                      )}
                    </div>
                  )}
                </div>
              </div>

              {/* Footer Actions */}
              <div className="space-y-2.5 pt-4 border-t border-zinc-100 dark:border-zinc-800/80">
                {feedback && (
                  <p className="text-xs font-medium text-pink-600 dark:text-pink-400">
                    {feedback}
                  </p>
                )}
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    aria-label={
                      savedPostIdSet.has(selectedImage._id)
                        ? "Remove from favourites"
                        : "Save to favourites"
                    }
                    disabled={pendingSaveIds.has(selectedImage._id)}
                    onClick={(e) => toggleSavePost(selectedImage, e)}
                    className={`flex-1 inline-flex items-center justify-center gap-2 py-2.5 px-4 rounded-xl text-sm font-semibold transition disabled:opacity-50 ${
                      savedPostIdSet.has(selectedImage._id)
                        ? "bg-rose-500/15 text-rose-600 dark:text-rose-400 hover:bg-rose-500/25"
                        : "bg-gradient-to-r from-rose-500 to-pink-600 text-white shadow-sm hover:opacity-95"
                    }`}
                  >
                    {savedPostIdSet.has(selectedImage._id) ? (
                      <>
                        <FaHeart />
                        <span>Saved</span>
                      </>
                    ) : (
                      <>
                        <FaRegHeart />
                        <span>Save Photo</span>
                      </>
                    )}
                  </button>
                  <button
                    type="button"
                    aria-label="Share image"
                    onClick={handleShare}
                    className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl border border-zinc-200/90 dark:border-zinc-800 text-sm font-medium text-zinc-700 dark:text-zinc-300 hover:bg-zinc-100 dark:hover:bg-zinc-800 transition"
                  >
                    <BiShare className="text-base" />
                    <span>Share</span>
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default ImageGrid;
