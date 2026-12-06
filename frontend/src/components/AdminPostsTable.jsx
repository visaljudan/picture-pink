import { useMemo, useState } from "react";
import AdminLayout from "../layouts/AdminLayout";
import { useSharedPosts } from "../context/posts";
import { useBodyScrollLock } from "../hooks/useBodyScrollLock";
import moment from "moment";
import axios, { getApiErrorMessage } from "../api/axios";
import { FaTimes } from "react-icons/fa";
import { BiCamera, BiLinkExternal, BiSearch } from "react-icons/bi";
import { filterPosts } from "../utils/filters";
import { isSafeExternalUrl } from "../utils/postTaxonomy";

const STATUS_BADGE = {
  approved: "bg-emerald-500/15 text-emerald-600 dark:text-emerald-400",
  pending: "bg-amber-500/15 text-amber-600 dark:text-amber-400",
  unapproved: "bg-rose-500/15 text-rose-600 dark:text-rose-400",
};

const fieldClass =
  "w-full rounded-xl px-3.5 py-2 text-sm bg-white dark:bg-[#14141A] border border-zinc-200/80 dark:border-zinc-800 text-zinc-900 dark:text-zinc-100 placeholder-zinc-400 focus:outline-none focus:ring-2 focus:ring-pink-500/25 focus:border-pink-400 transition";

const AdminPostsTable = ({
  page,
  title,
  approveFilter,
  allowedOptions,
}) => {
  const {
    posts = [],
    loading: postsLoading = false,
    error: postsError = "",
  } = useSharedPosts() || {};
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [selectedPost, setSelectedPost] = useState(null);
  const [previewPost, setPreviewPost] = useState(null);
  const [targetApprove, setTargetApprove] = useState(approveFilter);
  const [rejectionReason, setRejectionReason] = useState("");
  const [searchText, setSearchText] = useState("");
  const [selectedDate, setSelectedDate] = useState("");

  useBodyScrollLock(isModalOpen || Boolean(previewPost));

  const visiblePosts = useMemo(
    () =>
      filterPosts(posts, {
        searchText,
        selectedDate,
        approveFilter,
      }),
    [posts, searchText, selectedDate, approveFilter]
  );

  const handleStatusChange = (post, nextValue) => {
    if (nextValue === post.approve) return;
    setPreviewPost(null);
    setSelectedPost(post);
    setTargetApprove(nextValue);
    setRejectionReason(nextValue === "unapproved" ? post.rejectionReason || "" : "");
    setError("");
    setIsModalOpen(true);
  };

  const handleCloseModal = () => {
    setIsModalOpen(false);
    setSelectedPost(null);
    setRejectionReason("");
    setError("");
  };

  const handleSubmit = async () => {
    if (!selectedPost?._id || submitting) return;
    setSubmitting(true);
    setError("");
    try {
      const payload = { approve: targetApprove };
      if (targetApprove === "unapproved") {
        payload.rejectionReason = rejectionReason.trim();
      }
      await axios.put(`/posts/${selectedPost._id}`, payload);
      handleCloseModal();
    } catch (err) {
      setError(getApiErrorMessage(err, "Failed to update approval status."));
    } finally {
      setSubmitting(false);
    }
  };

  const isApproving = targetApprove === "approved";
  const actionableOptions = allowedOptions.filter(
    (opt) => opt.value !== approveFilter
  );

  return (
    <AdminLayout page={page}>
      <div className="space-y-6">
        <div className="flex flex-wrap items-end justify-between gap-2">
          <div>
            <h1 className="text-2xl font-bold tracking-tight text-zinc-900 dark:text-zinc-100">
              {title}
            </h1>
            <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-0.5">
              {visiblePosts.length} {visiblePosts.length === 1 ? "post" : "posts"}
            </p>
          </div>
        </div>

        {/* Search & Date Filter */}
        <div className="flex flex-col sm:flex-row items-center gap-3">
          <div className="relative flex-1 w-full">
            <BiSearch className="absolute left-3.5 top-1/2 -translate-y-1/2 text-zinc-400" />
            <input
              type="text"
              aria-label="Search posts"
              placeholder="Search by title, tags, category, credit, or creator..."
              value={searchText}
              onChange={(e) => setSearchText(e.target.value)}
              className={`${fieldClass} pl-9`}
            />
          </div>
          <input
            type="date"
            aria-label="Filter by date"
            value={selectedDate}
            onChange={(e) => setSelectedDate(e.target.value)}
            className={`${fieldClass} sm:w-52`}
          />
        </div>

        {/* Table Card */}
        <div className="rounded-3xl border border-zinc-200/80 dark:border-zinc-800 bg-white dark:bg-[#14141A] overflow-hidden">
          <div className="overflow-x-auto">
            <table className="min-w-full text-left text-sm">
              <thead className="border-b border-zinc-200/80 dark:border-zinc-800 text-xs text-zinc-500 dark:text-zinc-400">
                <tr>
                  <th className="py-3.5 px-4 font-medium">Post</th>
                  <th className="py-3.5 px-4 font-medium">Description</th>
                  <th className="py-3.5 px-4 font-medium">Creator</th>
                  <th className="py-3.5 px-4 font-medium">Date</th>
                  <th className="py-3.5 px-4 font-medium">Status</th>
                  <th className="py-3.5 px-4 font-medium text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-100 dark:divide-zinc-800/70">
                {postsLoading ? (
                  <tr>
                    <td colSpan={6} className="py-10 text-center text-sm text-zinc-500">
                      Loading posts...
                    </td>
                  </tr>
                ) : postsError ? (
                  <tr>
                    <td colSpan={6} className="py-10 text-center text-sm text-rose-500">
                      {postsError}
                    </td>
                  </tr>
                ) : visiblePosts.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="py-10 text-center text-sm text-zinc-500">
                      No posts found.
                    </td>
                  </tr>
                ) : (
                  visiblePosts.map((item) => (
                    <tr
                      key={item._id}
                      className="hover:bg-zinc-50/80 dark:hover:bg-zinc-800/30 transition"
                    >
                      <td className="py-3 px-4">
                        <button
                          type="button"
                          onClick={() => setPreviewPost(item)}
                          className="flex items-center gap-3 text-left group"
                        >
                          <img
                            src={item.image}
                            alt={item.title}
                            loading="lazy"
                            decoding="async"
                            className="w-12 h-12 object-cover rounded-xl shrink-0 ring-1 ring-zinc-200/70 dark:ring-zinc-700 group-hover:ring-pink-500 transition"
                          />
                          <div className="min-w-0">
                            <span className="block font-semibold text-zinc-900 dark:text-zinc-100 group-hover:text-pink-600 dark:group-hover:text-pink-400 transition">
                              {item.title}
                            </span>
                            <div className="flex flex-wrap items-center gap-1.5 mt-1">
                              <span className="inline-block px-2 py-0.5 rounded-full text-[10px] font-semibold bg-pink-500/10 text-pink-600 dark:text-pink-400">
                                {item.category || "Other"}
                              </span>
                              {Array.isArray(item.tags) && item.tags.length > 0 && (
                                <span className="text-[11px] text-zinc-400 dark:text-zinc-500 truncate max-w-[140px]">
                                  {item.tags.slice(0, 2).map((t) => `#${t}`).join(" ")}
                                  {item.tags.length > 2 ? ` +${item.tags.length - 2}` : ""}
                                </span>
                              )}
                              {(isSafeExternalUrl(item.source_url) ||
                                isSafeExternalUrl(item.portfolio_url)) && (
                                <BiLinkExternal
                                  className="text-xs text-pink-500 shrink-0"
                                  title="Includes attribution links"
                                />
                              )}
                            </div>
                          </div>
                        </button>
                      </td>
                      <td className="py-3 px-4 text-xs text-zinc-500 dark:text-zinc-400 max-w-xs">
                        <p className="truncate">{item.description}</p>
                        {item.approve === "unapproved" && item.rejectionReason && (
                          <p className="text-[11px] text-rose-500 dark:text-rose-400 truncate mt-0.5">
                            Reason: {item.rejectionReason}
                          </p>
                        )}
                      </td>
                      <td className="py-3 px-4 text-xs text-zinc-600 dark:text-zinc-300">
                        {item.user_id?.email || item.user_id?.name || "Unknown"}
                      </td>
                      <td className="py-3 px-4 text-xs text-zinc-500 dark:text-zinc-400 whitespace-nowrap">
                        {moment(item.createdAt).format("MMM D, YYYY")}
                      </td>
                      <td className="py-3 px-4">
                        <span
                          className={`inline-block px-2.5 py-0.5 text-[11px] font-semibold rounded-full ${
                            STATUS_BADGE[item.approve] ||
                            "bg-zinc-200 text-zinc-700"
                          }`}
                        >
                          {String(item.approve || "").toUpperCase()}
                        </span>
                      </td>
                      <td className="py-3 px-4 text-right whitespace-nowrap space-x-1.5">
                        {actionableOptions.map((opt) => (
                          <button
                            key={opt.value}
                            type="button"
                            onClick={() => handleStatusChange(item, opt.value)}
                            className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition ${
                              opt.value === "approved"
                                ? "bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 hover:bg-emerald-600 hover:text-white"
                                : "bg-rose-500/15 text-rose-600 dark:text-rose-400 hover:bg-rose-600 hover:text-white"
                            }`}
                          >
                            {opt.value === "approved" ? "Approve" : "Unapprove"}
                          </button>
                        ))}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      {/* Full Image & Details Preview Modal */}
      {previewPost && (
        <div
          className="fixed inset-0 bg-black/75 backdrop-blur-sm flex items-center justify-center z-50 p-4"
          onClick={() => setPreviewPost(null)}
        >
          <div
            className="bg-white dark:bg-[#14141A] border border-zinc-200/80 dark:border-zinc-800 w-full max-w-3xl max-h-[90vh] overflow-y-auto md:overflow-hidden rounded-3xl shadow-2xl grid grid-cols-1 md:grid-cols-12"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="md:col-span-7 bg-zinc-100 dark:bg-[#0B0B0F] flex items-center justify-center p-4">
              <img
                src={previewPost.image}
                alt={previewPost.title}
                className="max-h-[60vh] md:max-h-[78vh] w-auto max-w-full object-contain rounded-2xl"
              />
            </div>
            <div className="md:col-span-5 p-6 flex flex-col justify-between gap-4 md:overflow-y-auto">
              <div className="space-y-3">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <h2 className="text-lg font-bold text-zinc-900 dark:text-zinc-100">
                      {previewPost.title}
                    </h2>
                    <p className="text-xs text-zinc-500 dark:text-zinc-400">
                      By {previewPost.user_id?.name || "Unknown"}
                      {previewPost.user_id?.email
                        ? ` (${previewPost.user_id.email})`
                        : ""}
                    </p>
                  </div>
                  <button
                    type="button"
                    aria-label="Close preview"
                    onClick={() => setPreviewPost(null)}
                    className="h-8 w-8 rounded-full border border-zinc-200 dark:border-zinc-800 flex items-center justify-center text-zinc-500 shrink-0"
                  >
                    <FaTimes />
                  </button>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-pink-500/10 text-pink-600 dark:text-pink-400 border border-pink-500/20">
                    {previewPost.category || "Other"}
                  </span>
                </div>

                <p className="text-sm text-zinc-600 dark:text-zinc-400 whitespace-pre-line leading-relaxed">
                  {previewPost.description}
                </p>

                {Array.isArray(previewPost.tags) && previewPost.tags.length > 0 && (
                  <div className="flex flex-wrap gap-1.5">
                    {previewPost.tags.map((tag) => (
                      <span
                        key={tag}
                        className="px-2.5 py-0.5 rounded-full text-xs font-medium bg-zinc-100 dark:bg-zinc-800/80 text-zinc-600 dark:text-zinc-300"
                      >
                        #{tag}
                      </span>
                    ))}
                  </div>
                )}

                {previewPost.credit && (
                  <p className="flex items-center gap-1.5 text-xs text-zinc-500 dark:text-zinc-400">
                    <BiCamera className="text-pink-500 shrink-0 text-sm" />
                    <span>{previewPost.credit}</span>
                  </p>
                )}

                {(isSafeExternalUrl(previewPost.source_url) ||
                  isSafeExternalUrl(previewPost.portfolio_url)) && (
                  <div className="flex flex-wrap gap-2">
                    {isSafeExternalUrl(previewPost.source_url) && (
                      <a
                        href={previewPost.source_url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-semibold border border-zinc-200/80 dark:border-zinc-800 bg-zinc-50 dark:bg-[#0B0B0F] text-zinc-700 dark:text-zinc-200 hover:border-pink-400 hover:text-pink-600 dark:hover:text-pink-400 transition"
                      >
                        <span>View Source</span>
                        <BiLinkExternal className="text-xs" />
                      </a>
                    )}
                    {isSafeExternalUrl(previewPost.portfolio_url) && (
                      <a
                        href={previewPost.portfolio_url}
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

                {previewPost.rejectionReason && (
                  <div className="rounded-xl bg-rose-500/10 border border-rose-500/20 p-3 text-xs text-rose-600 dark:text-rose-400">
                    <span className="font-semibold">Rejection reason: </span>
                    {previewPost.rejectionReason}
                  </div>
                )}
              </div>

              <div className="flex items-center justify-end gap-2 pt-3 border-t border-zinc-200/80 dark:border-zinc-800">
                {actionableOptions.map((opt) => (
                  <button
                    key={opt.value}
                    type="button"
                    onClick={() => handleStatusChange(previewPost, opt.value)}
                    className={`px-3.5 py-2 rounded-xl text-xs font-semibold transition ${
                      opt.value === "approved"
                        ? "bg-emerald-600 text-white hover:bg-emerald-700"
                        : "bg-rose-600 text-white hover:bg-rose-700"
                    }`}
                  >
                    {opt.value === "approved" ? "Approve" : "Unapprove"}
                  </button>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Confirmation Modal */}
      {isModalOpen && (
        <div
          className="fixed inset-0 bg-black/70 backdrop-blur-sm flex items-center justify-center z-50 p-4"
          onClick={handleCloseModal}
        >
          <div
            className="bg-white dark:bg-[#14141A] border border-zinc-200/80 dark:border-zinc-800 p-6 relative w-full max-w-sm rounded-3xl shadow-2xl space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-bold text-zinc-900 dark:text-zinc-100">
                Change Review Status
              </h2>
              <button
                type="button"
                aria-label="Close modal"
                onClick={handleCloseModal}
                className="h-8 w-8 rounded-full border border-zinc-200 dark:border-zinc-800 flex items-center justify-center text-zinc-500"
              >
                <FaTimes />
              </button>
            </div>
            <p className="text-sm text-zinc-600 dark:text-zinc-400">
              Are you sure you want to{" "}
              <span
                className={`font-semibold ${
                  isApproving
                    ? "text-emerald-600 dark:text-emerald-400"
                    : "text-rose-600 dark:text-rose-400"
                }`}
              >
                {isApproving ? "approve" : "unapprove"}
              </span>{" "}
              &quot;{selectedPost?.title}&quot;?
            </p>
            {!isApproving && (
              <div>
                <label
                  htmlFor="rejection-reason"
                  className="block text-xs font-medium text-zinc-600 dark:text-zinc-400 mb-1.5"
                >
                  Reason (optional, shown to creator)
                </label>
                <textarea
                  id="rejection-reason"
                  rows={3}
                  maxLength={500}
                  placeholder="e.g., Image is blurry or violates gallery guidelines..."
                  value={rejectionReason}
                  onChange={(e) => setRejectionReason(e.target.value)}
                  className={fieldClass}
                />
              </div>
            )}
            {error && <p className="text-rose-600 text-xs">{error}</p>}
            <div className="flex items-center justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={handleCloseModal}
                className="px-4 py-2 rounded-xl border border-zinc-200 dark:border-zinc-800 text-xs font-medium text-zinc-600 dark:text-zinc-300 hover:bg-zinc-100 dark:hover:bg-zinc-800"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={submitting}
                onClick={handleSubmit}
                className={`px-4 py-2 rounded-xl text-white text-xs font-semibold transition disabled:opacity-50 ${
                  isApproving
                    ? "bg-emerald-600 hover:bg-emerald-700"
                    : "bg-rose-600 hover:bg-rose-700"
                }`}
              >
                {submitting
                  ? "Saving..."
                  : isApproving
                    ? "Approve"
                    : "Unapprove"}
              </button>
            </div>
          </div>
        </div>
      )}
    </AdminLayout>
  );
};

export default AdminPostsTable;
