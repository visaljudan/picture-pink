import { useEffect, useMemo, useState } from "react";
import { BiSearch, BiShare } from "react-icons/bi";
import { FaHeart, FaRegHeart, FaTimes } from "react-icons/fa";
import { Link, useNavigate } from "react-router-dom";
import moment from "moment";
import { useSelector } from "react-redux";
import axios, { getApiErrorMessage } from "../api/axios";
import { useSavesHook } from "../hooks/useSave";
import { useBodyScrollLock } from "../hooks/useBodyScrollLock";
import { filterPosts } from "../utils/filters";

const ImageGrid = ({ posts = [] }) => {
  const navigate = useNavigate();
  const [selectedImage, setSelectedImage] = useState(null);
  const { currentUser } = useSelector((state) => state.user);
  const user = currentUser?.data;
  const { fetchSavesByUserID, userSaves } = useSavesHook();
  const [searchText, setSearchText] = useState("");
  const [selectedDate, setSelectedDate] = useState("");
  const [onlySaved, setOnlySaved] = useState(false);
  const [savingId, setSavingId] = useState(null);
  const [feedback, setFeedback] = useState("");

  useBodyScrollLock(Boolean(selectedImage));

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
      statusFilter: "active",
      approveFilter: "approved",
    });
    if (!onlySaved) return base;
    return base.filter((post) => savedPostIdSet.has(post._id));
  }, [posts, searchText, selectedDate, onlySaved, savedPostIdSet]);

  const handleImageClick = (image) => {
    setFeedback("");
    setSelectedImage(image);
  };

  const handleCloseModal = () => {
    setSelectedImage(null);
    setFeedback("");
  };

  const toggleSavePost = async (postId, e) => {
    e?.stopPropagation?.();
    e?.preventDefault?.();

    if (!user?._id) {
      handleCloseModal();
      navigate("/signin");
      return;
    }

    if (!postId || savingId) return;

    setSavingId(postId);
    setFeedback("");
    try {
      await axios.post("/saves", {
        user_id: user._id,
        post_id: postId,
      });
      await fetchSavesByUserID(user);
    } catch (err) {
      setFeedback(getApiErrorMessage(err, "Could not update favourite."));
    } finally {
      setSavingId(null);
    }
  };

  const handleShare = async () => {
    if (!selectedImage) return;
    const shareUrl = window.location.href;
    try {
      if (navigator.share) {
        await navigator.share({
          title: selectedImage.title,
          text: selectedImage.description,
          url: shareUrl,
        });
      } else if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(selectedImage.image || shareUrl);
        setFeedback("Link copied to clipboard!");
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

  const hasFilters = Boolean(searchText || selectedDate || onlySaved);

  return (
    <div className="w-full space-y-6">
      {/* Compact Pill Filter Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2.5 flex-1">
          <div className="relative flex-1 min-w-[220px] max-w-md">
            <BiSearch className="absolute left-3.5 top-1/2 -translate-y-1/2 text-zinc-400 text-base pointer-events-none" />
            <input
              type="text"
              aria-label="Search images"
              placeholder="Search photos, descriptions, or creators..."
              className="w-full pl-10 pr-4 py-2 rounded-full text-sm bg-white dark:bg-[#14141A] border border-zinc-200/80 dark:border-zinc-800 text-zinc-900 dark:text-zinc-100 placeholder-zinc-400 focus:outline-none focus:ring-2 focus:ring-pink-500/25 focus:border-pink-400 transition"
              value={searchText}
              onChange={(e) => setSearchText(e.target.value)}
            />
          </div>

          <input
            type="date"
            aria-label="Filter by date"
            value={selectedDate}
            onChange={(e) => setSelectedDate(e.target.value)}
            className="px-3.5 py-2 rounded-full text-sm bg-white dark:bg-[#14141A] border border-zinc-200/80 dark:border-zinc-800 text-zinc-700 dark:text-zinc-300 focus:outline-none focus:ring-2 focus:ring-pink-500/25 focus:border-pink-400 transition"
          />

          {user && (
            <button
              type="button"
              onClick={() => setOnlySaved((prev) => !prev)}
              className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full text-sm font-medium transition ${
                onlySaved
                  ? "bg-zinc-900 text-white dark:bg-zinc-100 dark:text-zinc-900"
                  : "bg-white dark:bg-[#14141A] border border-zinc-200/80 dark:border-zinc-800 text-zinc-600 dark:text-zinc-300 hover:bg-zinc-100 dark:hover:bg-zinc-800"
              }`}
            >
              <FaHeart className={onlySaved ? "text-rose-400" : "text-rose-500"} />
              <span>Saved</span>
            </button>
          )}

          {hasFilters && (
            <button
              type="button"
              onClick={() => {
                setSearchText("");
                setSelectedDate("");
                setOnlySaved(false);
              }}
              className="px-3.5 py-2 rounded-full text-xs font-medium text-zinc-500 hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-zinc-100 transition"
            >
              Clear
            </button>
          )}
        </div>

        <span className="text-xs text-zinc-500 dark:text-zinc-400">
          {approvedPosts.length} {approvedPosts.length === 1 ? "photo" : "photos"}
        </span>
      </div>

      {/* Edge-to-Edge Masonry Grid */}
      {approvedPosts.length === 0 ? (
        <div className="py-16 text-center rounded-3xl border border-dashed border-zinc-200 dark:border-zinc-800 bg-white/60 dark:bg-[#14141A]/60">
          <p className="text-sm font-medium text-zinc-600 dark:text-zinc-400">
            No photos found.
          </p>
          {hasFilters && (
            <p className="text-xs text-zinc-400 mt-1">
              Try adjusting your search or date filter.
            </p>
          )}
        </div>
      ) : (
        <div className="columns-2 sm:columns-3 lg:columns-4 gap-4 space-y-4">
          {approvedPosts.map((image) => {
            const isSaved = savedPostIdSet.has(image._id);
            return (
              <article
                key={image._id}
                onClick={() => handleImageClick(image)}
                className="masonry-item group relative rounded-2xl overflow-hidden bg-zinc-100 dark:bg-zinc-900 shadow-sm hover:shadow-xl transition-all duration-200 cursor-pointer"
              >
                <img
                  src={image.image}
                  alt={image.title}
                  loading="lazy"
                  className="w-full h-auto object-cover block transition-transform duration-300 group-hover:scale-[1.03]"
                />
                {/* Hover Vignette Overlay */}
                <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-black/15 to-transparent opacity-0 group-hover:opacity-100 transition-opacity duration-200 p-3.5 flex flex-col justify-between">
                  <div className="flex justify-end">
                    <button
                      type="button"
                      aria-label={
                        isSaved ? "Remove from favourites" : "Save to favourites"
                      }
                      disabled={savingId === image._id}
                      onClick={(e) => toggleSavePost(image._id, e)}
                      className={`h-8 w-8 rounded-full backdrop-blur-md flex items-center justify-center text-sm transition ${
                        isSaved
                          ? "bg-rose-500 text-white"
                          : "bg-black/45 text-white hover:bg-rose-500"
                      }`}
                    >
                      {isSaved ? <FaHeart /> : <FaRegHeart />}
                    </button>
                  </div>
                  <div className="text-white">
                    <p className="text-sm font-semibold leading-snug line-clamp-1">
                      {image.title}
                    </p>
                    <p className="text-xs text-white/75 mt-0.5 line-clamp-1">
                      {image.user_id?.name || "Creator"}
                    </p>
                  </div>
                </div>
                {isSaved && (
                  <span className="group-hover:hidden absolute top-2.5 right-2.5 h-7 w-7 rounded-full bg-black/50 backdrop-blur text-rose-400 text-xs flex items-center justify-center">
                    <FaHeart />
                  </span>
                )}
              </article>
            );
          })}
        </div>
      )}

      {/* Split Lightbox Modal */}
      {selectedImage && (
        <div
          className="fixed inset-0 bg-black/75 backdrop-blur-sm flex items-center justify-center z-50 p-4"
          onClick={handleCloseModal}
        >
          <div
            className="bg-white dark:bg-[#14141A] border border-zinc-200/80 dark:border-zinc-800 w-full max-w-4xl max-h-[90vh] overflow-y-auto md:overflow-hidden rounded-3xl shadow-2xl grid grid-cols-1 md:grid-cols-12"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Photo Frame */}
            <div className="md:col-span-7 bg-zinc-100 dark:bg-[#0B0B0F] flex items-center justify-center p-4 md:max-h-[85vh]">
              <img
                src={selectedImage.image}
                alt={selectedImage.title}
                className="max-h-[55vh] md:max-h-[80vh] w-auto max-w-full object-contain rounded-2xl"
              />
            </div>

            {/* Metadata & Actions Panel */}
            <div className="md:col-span-5 p-6 flex flex-col justify-between gap-6 md:max-h-[85vh] md:overflow-y-auto">
              <div className="space-y-4">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2.5 min-w-0">
                    {selectedImage?.user_id?.profile_image ? (
                      <img
                        src={selectedImage.user_id.profile_image}
                        alt={selectedImage.user_id.name || "Creator"}
                        className="h-9 w-9 rounded-full object-cover ring-2 ring-pink-500/20 shrink-0"
                      />
                    ) : (
                      <div className="h-9 w-9 rounded-full bg-gradient-to-tr from-rose-500 to-pink-400 text-white text-xs font-bold flex items-center justify-center shrink-0">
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
                          className="block text-sm font-semibold text-zinc-900 dark:text-zinc-100 hover:text-pink-600 dark:hover:text-pink-400 truncate"
                        >
                          {selectedImage.user_id.name || "Unknown"}
                        </Link>
                      ) : (
                        <span className="block text-sm font-semibold text-zinc-700 dark:text-zinc-300">
                          Unknown
                        </span>
                      )}
                      <p className="text-xs text-zinc-500 dark:text-zinc-400">
                        {moment(selectedImage.createdAt).format("MMM D, YYYY")}
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    aria-label="Close modal"
                    onClick={handleCloseModal}
                    className="h-8 w-8 rounded-full border border-zinc-200 dark:border-zinc-800 flex items-center justify-center text-zinc-500 hover:text-zinc-900 dark:hover:text-zinc-100 transition shrink-0"
                  >
                    <FaTimes />
                  </button>
                </div>

                <div className="space-y-2 pt-2">
                  <h3 className="text-xl font-bold tracking-tight text-zinc-900 dark:text-zinc-100">
                    {selectedImage.title}
                  </h3>
                  <p className="text-sm text-zinc-600 dark:text-zinc-400 leading-relaxed whitespace-pre-line">
                    {selectedImage.description}
                  </p>
                </div>
              </div>

              <div className="space-y-2 pt-4 border-t border-zinc-200/80 dark:border-zinc-800">
                {feedback && (
                  <p className="text-xs text-pink-600 dark:text-pink-400">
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
                    disabled={savingId === selectedImage._id}
                    onClick={(e) => toggleSavePost(selectedImage._id, e)}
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
                    className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl border border-zinc-200 dark:border-zinc-800 text-sm font-medium text-zinc-700 dark:text-zinc-300 hover:bg-zinc-100 dark:hover:bg-zinc-800 transition"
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
