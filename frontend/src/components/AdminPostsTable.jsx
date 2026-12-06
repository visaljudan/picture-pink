import { useMemo, useState } from "react";
import AdminLayout from "../layouts/AdminLayout";
import { usePostsHook } from "../hooks/usePosts";
import { useBodyScrollLock } from "../hooks/useBodyScrollLock";
import moment from "moment";
import axios, { getApiErrorMessage } from "../api/axios";
import { FaTimes } from "react-icons/fa";
import { BiSearch } from "react-icons/bi";
import { filterPosts } from "../utils/filters";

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
  const { posts, loading: postsLoading, error: postsError } = usePostsHook();
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [selectedPost, setSelectedPost] = useState(null);
  const [targetApprove, setTargetApprove] = useState(approveFilter);
  const [searchText, setSearchText] = useState("");
  const [selectedDate, setSelectedDate] = useState("");

  useBodyScrollLock(isModalOpen);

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
    setSelectedPost(post);
    setTargetApprove(nextValue);
    setError("");
    setIsModalOpen(true);
  };

  const handleCloseModal = () => {
    setIsModalOpen(false);
    setSelectedPost(null);
    setError("");
  };

  const handleSubmit = async () => {
    if (!selectedPost?._id || submitting) return;
    setSubmitting(true);
    setError("");
    try {
      await axios.put(`/posts/${selectedPost._id}`, {
        approve: targetApprove,
      });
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
              placeholder="Search by title, description, or creator..."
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
                        <div className="flex items-center gap-3">
                          <img
                            src={item.image}
                            alt={item.title}
                            className="w-12 h-12 object-cover rounded-xl shrink-0"
                          />
                          <span className="font-semibold text-zinc-900 dark:text-zinc-100">
                            {item.title}
                          </span>
                        </div>
                      </td>
                      <td className="py-3 px-4 text-xs text-zinc-500 dark:text-zinc-400 max-w-xs truncate">
                        {item.description}
                      </td>
                      <td className="py-3 px-4 text-xs text-zinc-600 dark:text-zinc-300">
                        {item.user_id?.email || "Unknown"}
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
                  isApproving ? "text-emerald-600 dark:text-emerald-400" : "text-rose-600 dark:text-rose-400"
                }`}
              >
                {isApproving ? "approve" : "unapprove"}
              </span>{" "}
              &quot;{selectedPost?.title}&quot;?
            </p>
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
