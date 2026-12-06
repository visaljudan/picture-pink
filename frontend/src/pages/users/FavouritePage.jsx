import { useEffect, useMemo, useState } from "react";
import { useSavesHook } from "../../hooks/useSave";
import { useBodyScrollLock } from "../../hooks/useBodyScrollLock";
import MainLayout from "../../layouts/MainLayout";
import { useSelector } from "react-redux";
import { BiCamera, BiLinkExternal, BiSearch, BiShare } from "react-icons/bi";
import { FaHeart, FaTimes } from "react-icons/fa";
import { Link } from "react-router-dom";
import moment from "moment";
import axios, { getApiErrorMessage } from "../../api/axios";
import { filterSaves } from "../../utils/filters";
import { isSafeExternalUrl } from "../../utils/postTaxonomy";

const FavouritePage = () => {
  const { currentUser } = useSelector((state) => state.user);
  const user = currentUser?.data;
  const { fetchSavesByUserID, userSaves, loading } = useSavesHook();
  const [selectedSaveId, setSelectedSaveId] = useState(null);
  const [searchText, setSearchText] = useState("");
  const [selectedDate, setSelectedDate] = useState("");
  const [updating, setUpdating] = useState(false);
  const [feedback, setFeedback] = useState("");

  const handleImageClick = (save) => {
    setFeedback("");
    setSelectedSaveId(save._id);
  };

  const handleCloseModal = () => {
    setSelectedSaveId(null);
    setFeedback("");
  };

  useEffect(() => {
    if (user?._id) {
      fetchSavesByUserID(user);
    }
  }, [user, fetchSavesByUserID]);

  const approvedSaves = useMemo(
    () =>
      filterSaves(userSaves, {
        searchText,
        selectedDate,
        onlyApprovedActive: true,
      }),
    [userSaves, searchText, selectedDate]
  );

  const selectedSave = useMemo(
    () => approvedSaves.find((save) => save._id === selectedSaveId) || null,
    [approvedSaves, selectedSaveId]
  );

  useBodyScrollLock(Boolean(selectedSave));

  const handleToggleSave = async (postId, e) => {
    e?.stopPropagation?.();
    if (!user?._id || !postId || updating) return;
    setUpdating(true);
    setFeedback("");
    try {
      await axios.post("/saves", {
        user_id: user._id,
        post_id: postId,
      });
      await fetchSavesByUserID(user);
      if (selectedSave?.post_id?._id === postId) {
        handleCloseModal();
      }
    } catch (err) {
      setFeedback(getApiErrorMessage(err, "Could not update favourite."));
    } finally {
      setUpdating(false);
    }
  };

  const handleShare = async () => {
    if (!selectedSave?.post_id) return;
    const shareUrl = `${window.location.origin}/?post=${selectedSave.post_id._id}`;
    try {
      if (navigator.share) {
        await navigator.share({
          title: selectedSave.post_id.title,
          text: selectedSave.post_id.description,
          url: shareUrl,
        });
      } else if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(shareUrl);
        setFeedback("Permalink copied to clipboard!");
      }
    } catch {
      // Ignore cancelled share
    }
  };

  const postAuthor =
    selectedSave?.post_id?.user_id &&
    typeof selectedSave.post_id.user_id === "object"
      ? selectedSave.post_id.user_id
      : selectedSave?.user_id;

  return (
    <MainLayout>
      <div className="space-y-6">
        <div className="space-y-1">
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-zinc-900 dark:text-zinc-100">
            My Favourites
          </h1>
          <p className="text-sm text-zinc-500 dark:text-zinc-400">
            Photos you&apos;ve saved for inspiration.
          </p>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2.5 flex-1">
            <div className="relative flex-1 min-w-[220px] max-w-md">
              <BiSearch className="absolute left-3.5 top-1/2 -translate-y-1/2 text-zinc-400" />
              <input
                type="text"
                aria-label="Search favourites"
                placeholder="Search saved photos, tags, or credits..."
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
          </div>
          <span className="text-xs text-zinc-500 dark:text-zinc-400">
            {approvedSaves.length} saved
          </span>
        </div>

        {loading ? (
          <p className="text-center text-sm text-zinc-500 py-16">
            Loading favourites...
          </p>
        ) : approvedSaves.length === 0 ? (
          <div className="py-16 text-center rounded-3xl border border-dashed border-zinc-200 dark:border-zinc-800 bg-white/60 dark:bg-[#14141A]/60 space-y-2">
            <p className="text-sm font-medium text-zinc-600 dark:text-zinc-400">
              No saved photos yet.
            </p>
            <Link
              to="/"
              className="inline-block text-xs font-semibold text-pink-600 dark:text-pink-400 hover:underline"
            >
              Explore the gallery
            </Link>
          </div>
        ) : (
          <div className="columns-2 sm:columns-3 lg:columns-4 gap-4 space-y-4">
            {approvedSaves.map((save) => (
              <article
                key={save._id}
                onClick={() => handleImageClick(save)}
                className="masonry-item group relative rounded-2xl overflow-hidden bg-zinc-100 dark:bg-zinc-900 shadow-sm hover:shadow-xl transition-all duration-200 cursor-pointer"
              >
                <img
                  src={save.post_id.image}
                  alt={save.post_id.title}
                  loading="lazy"
                  className="w-full h-auto object-cover block transition-transform duration-300 group-hover:scale-[1.03]"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-black/15 to-transparent opacity-0 group-hover:opacity-100 transition-opacity duration-200 p-3.5 flex flex-col justify-between">
                  <div className="flex justify-end">
                    <button
                      type="button"
                      aria-label="Remove from favourites"
                      disabled={updating}
                      onClick={(e) => handleToggleSave(save.post_id._id, e)}
                      className="h-8 w-8 rounded-full bg-rose-500 text-white flex items-center justify-center text-sm hover:bg-rose-600 transition"
                    >
                      <FaHeart />
                    </button>
                  </div>
                  <div className="text-white">
                    <p className="text-sm font-semibold leading-snug line-clamp-1">
                      {save.post_id.title}
                    </p>
                  </div>
                </div>
              </article>
            ))}
          </div>
        )}
      </div>

      {/* Split Lightbox Modal */}
      {selectedSave?.post_id && (
        <div
          className="fixed inset-0 bg-black/75 backdrop-blur-sm flex items-center justify-center z-50 p-4"
          onClick={handleCloseModal}
        >
          <div
            className="bg-white dark:bg-[#14141A] border border-zinc-200/80 dark:border-zinc-800 w-full max-w-4xl max-h-[90vh] overflow-y-auto md:overflow-hidden rounded-3xl shadow-2xl grid grid-cols-1 md:grid-cols-12"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="md:col-span-7 bg-zinc-100 dark:bg-[#0B0B0F] flex items-center justify-center p-4 md:max-h-[85vh]">
              <img
                src={selectedSave.post_id.image}
                alt={selectedSave.post_id.title}
                className="max-h-[55vh] md:max-h-[80vh] w-auto max-w-full object-contain rounded-2xl"
              />
            </div>

            <div className="md:col-span-5 p-6 flex flex-col justify-between gap-6 md:max-h-[85vh] md:overflow-y-auto">
              <div className="space-y-4">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <div className="h-9 w-9 rounded-full bg-gradient-to-tr from-rose-500 to-pink-400 text-white text-xs font-bold flex items-center justify-center shrink-0">
                      {(postAuthor?.name || "U")[0].toUpperCase()}
                    </div>
                    <div className="min-w-0">
                      {postAuthor?._id ? (
                        <Link
                          to={
                            user?._id !== postAuthor._id
                              ? `/profile/${postAuthor._id}`
                              : "/account"
                          }
                          onClick={handleCloseModal}
                          className="block text-sm font-semibold text-zinc-900 dark:text-zinc-100 hover:text-pink-600 truncate"
                        >
                          {postAuthor.name || "Unknown"}
                        </Link>
                      ) : (
                        <span className="block text-sm font-semibold">Unknown</span>
                      )}
                      <p className="text-xs text-zinc-500 dark:text-zinc-400">
                        {moment(selectedSave.post_id.createdAt).format("MMM D, YYYY")}
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    aria-label="Close modal"
                    onClick={handleCloseModal}
                    className="h-8 w-8 rounded-full border border-zinc-200 dark:border-zinc-800 flex items-center justify-center text-zinc-500"
                  >
                    <FaTimes />
                  </button>
                </div>

                <div className="space-y-3 pt-2">
                  <div>
                    <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-pink-500/10 text-pink-600 dark:text-pink-400 border border-pink-500/20">
                      {selectedSave.post_id.category || "Other"}
                    </span>
                  </div>

                  <h3 className="text-xl font-bold tracking-tight text-zinc-900 dark:text-zinc-100">
                    {selectedSave.post_id.title}
                  </h3>
                  <p className="text-sm text-zinc-600 dark:text-zinc-400 leading-relaxed whitespace-pre-line">
                    {selectedSave.post_id.description}
                  </p>

                  {Array.isArray(selectedSave.post_id.tags) &&
                    selectedSave.post_id.tags.length > 0 && (
                      <div className="flex flex-wrap gap-1.5 pt-1">
                        {selectedSave.post_id.tags.map((tag) => (
                          <button
                            key={tag}
                            type="button"
                            onClick={() => {
                              setSearchText(tag);
                              handleCloseModal();
                            }}
                            className="px-2.5 py-1 rounded-full text-xs font-medium bg-zinc-100 dark:bg-zinc-800/80 text-zinc-600 dark:text-zinc-300 hover:bg-pink-500/15 hover:text-pink-600 dark:hover:text-pink-400 transition"
                          >
                            #{tag}
                          </button>
                        ))}
                      </div>
                    )}

                  {selectedSave.post_id.credit && (
                    <p className="flex items-center gap-1.5 text-xs text-zinc-500 dark:text-zinc-400 pt-1">
                      <BiCamera className="text-pink-500 shrink-0 text-sm" />
                      <span>{selectedSave.post_id.credit}</span>
                    </p>
                  )}

                  {(isSafeExternalUrl(selectedSave.post_id.source_url) ||
                    isSafeExternalUrl(selectedSave.post_id.portfolio_url)) && (
                    <div className="flex flex-wrap gap-2 pt-1">
                      {isSafeExternalUrl(selectedSave.post_id.source_url) && (
                        <a
                          href={selectedSave.post_id.source_url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-semibold border border-zinc-200/80 dark:border-zinc-800 bg-zinc-50 dark:bg-[#0B0B0F] text-zinc-700 dark:text-zinc-200 hover:border-pink-400 hover:text-pink-600 dark:hover:text-pink-400 transition"
                        >
                          <span>View Source</span>
                          <BiLinkExternal className="text-xs" />
                        </a>
                      )}
                      {isSafeExternalUrl(selectedSave.post_id.portfolio_url) && (
                        <a
                          href={selectedSave.post_id.portfolio_url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-semibold border border-pink-200/80 dark:border-pink-500/30 bg-pink-500/10 text-pink-700 dark:text-pink-300 hover:bg-pink-500/20 transition"
                        >
                          <span>Creator Portfolio</span>
                          <BiLinkExternal className="text-xs" />
                        </a>
                      )}
                    </div>
                  )}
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
                    aria-label="Remove from favourites"
                    disabled={updating}
                    onClick={() => handleToggleSave(selectedSave.post_id._id)}
                    className="flex-1 inline-flex items-center justify-center gap-2 py-2.5 px-4 rounded-xl text-sm font-semibold bg-rose-500/15 text-rose-600 dark:text-rose-400 hover:bg-rose-500/25 transition disabled:opacity-50"
                  >
                    <FaHeart />
                    <span>Remove Favourite</span>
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
    </MainLayout>
  );
};

export default FavouritePage;
