import { useCallback, useEffect, useMemo, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import MainLayout from "../../layouts/MainLayout";
import { FaTimes } from "react-icons/fa";
import { useDispatch, useSelector } from "react-redux";
import { usePostsHook } from "../../hooks/usePosts";
import { useImageUpload } from "../../hooks/useImageUpload";
import { useBodyScrollLock } from "../../hooks/useBodyScrollLock";
import axios, { getApiErrorMessage } from "../../api/axios";
import { performSignOut } from "../../api/auth";
import { filterPosts } from "../../utils/filters";
import PostMetadataFields from "../../components/PostMetadataFields";
import {
  BiCalendar,
  BiCog,
  BiData,
  BiEdit,
  BiGridAlt,
  BiHeart,
  BiImage,
  BiLinkExternal,
  BiListUl,
  BiLogOut,
  BiPlus,
  BiSearch,
  BiTrash,
  BiX,
} from "react-icons/bi";
import moment from "moment";

const fieldClass =
  "w-full rounded-xl px-3.5 py-2.5 text-sm bg-zinc-50 dark:bg-[#0B0B0F] border border-zinc-200/80 dark:border-zinc-800 text-zinc-900 dark:text-zinc-100 placeholder-zinc-400 focus:bg-white dark:focus:bg-[#121217] focus:outline-none focus:ring-2 focus:ring-pink-500/20 focus:border-pink-400 transition";

const REVIEW_STYLE = {
  approved: {
    label: "Live",
    dot: "bg-emerald-500",
    pill: "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300",
    overlayPill: "bg-emerald-950/70 text-emerald-300 border border-emerald-500/30",
  },
  pending: {
    label: "Pending",
    dot: "bg-amber-500",
    pill: "bg-amber-500/15 text-amber-700 dark:text-amber-300",
    overlayPill: "bg-amber-950/75 text-amber-300 border border-amber-500/30",
  },
  unapproved: {
    label: "Rejected",
    dot: "bg-rose-500",
    pill: "bg-rose-500/15 text-rose-700 dark:text-rose-300",
    overlayPill: "bg-rose-950/75 text-rose-300 border border-rose-500/30",
  },
};

const AccountPage = () => {
  const { currentUser } = useSelector((state) => state.user);
  const user = currentUser?.data;
  const navigate = useNavigate();
  const dispatch = useDispatch();

  const {
    error: errorPosts,
    loading: loadingPosts,
    fetchPostsByUserID,
    userPosts,
  } = usePostsHook({ autoFetch: false });
  const {
    uploadImage,
    uploadProgress,
    uploadError,
    uploading,
    resetUploadState,
  } = useImageUpload("posts");

  const [loading, setLoading] = useState(false);
  const [signingOut, setSigningOut] = useState(false);
  const [error, setError] = useState("");
  const [isEdit, setIsEdit] = useState(false);
  const [isDelete, setIsDelete] = useState(false);
  const [selectedPost, setSelectedPost] = useState(null);
  const [imagePreview, setImagePreview] = useState(null);
  const [formData, setFormData] = useState({
    title: "",
    description: "",
    category: "Other",
    tags: [],
    credit: "",
    source_url: "",
    portfolio_url: "",
    status: "active",
    image: "",
  });
  const [searchText, setSearchText] = useState("");
  const [selectedDate, setSelectedDate] = useState("");
  const [showDatePicker, setShowDatePicker] = useState(false);
  const [statusFilter, setStatusFilter] = useState("");
  const [approveFilter, setApproveFilter] = useState("");
  const [viewMode, setViewMode] = useState("grid");

  useBodyScrollLock(isEdit || isDelete);

  const handleCloseModal = useCallback(() => {
    setIsEdit(false);
    setIsDelete(false);
    setSelectedPost(null);
    setError("");
    resetUploadState();
  }, [resetUploadState]);

  useEffect(() => {
    if (!isEdit && !isDelete) return undefined;
    const onKeyDown = (e) => {
      if (e.key === "Escape") handleCloseModal();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [isEdit, isDelete, handleCloseModal]);

  const handleSignOut = async (e) => {
    e.preventDefault();
    setSigningOut(true);
    await performSignOut(dispatch, navigate);
  };

  const handleEdit = (id) => {
    const post = userPosts.find((item) => item._id === id);
    if (!post) return;
    setSelectedPost(post);
    setFormData({
      title: post.title || "",
      description: post.description || "",
      category: post.category || "Other",
      tags: Array.isArray(post.tags) ? post.tags : [],
      credit: post.credit || "",
      source_url: post.source_url || "",
      portfolio_url: post.portfolio_url || "",
      status: post.status || "active",
      image: post.image || "",
    });
    setImagePreview(post.image || null);
    setError("");
    resetUploadState();
    setIsEdit(true);
  };

  const handleChange = (e) => {
    const { name, value } = e.target;
    setError("");
    setFormData((prev) => ({
      ...prev,
      [name]: value,
    }));
  };

  const handleImageChange = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    uploadImage(file, (downloadURL) => {
      setImagePreview(downloadURL);
      setFormData((prev) => ({
        ...prev,
        image: downloadURL,
      }));
    });
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!selectedPost?._id || loading || uploading) return;

    setLoading(true);
    setError("");
    try {
      await axios.put(`/posts/${selectedPost._id}`, formData);
      handleCloseModal();
    } catch (err) {
      setError(getApiErrorMessage(err, "Failed to update post."));
    } finally {
      setLoading(false);
    }
  };

  const handleDelete = (id) => {
    const post = userPosts.find((item) => item._id === id);
    if (!post) return;
    setSelectedPost(post);
    setError("");
    setIsDelete(true);
  };

  const handleConfirmDelete = async () => {
    if (!selectedPost?._id || loading) return;
    setLoading(true);
    setError("");
    try {
      await axios.delete(`/posts/${selectedPost._id}`);
      handleCloseModal();
    } catch (err) {
      setError(getApiErrorMessage(err, "Failed to delete post."));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (user?._id) {
      fetchPostsByUserID(user);
    }
  }, [user, fetchPostsByUserID]);

  const counts = useMemo(() => {
    const list = Array.isArray(userPosts) ? userPosts : [];
    let approved = 0;
    let pending = 0;
    let unapproved = 0;
    for (const post of list) {
      if (post?.approve === "approved") approved += 1;
      else if (post?.approve === "pending") pending += 1;
      else if (post?.approve === "unapproved") unapproved += 1;
    }
    return { total: list.length, approved, pending, unapproved };
  }, [userPosts]);

  const filteredPosts = useMemo(
    () =>
      filterPosts(userPosts, {
        searchText,
        selectedDate,
        statusFilter,
        approveFilter,
      }),
    [userPosts, searchText, selectedDate, statusFilter, approveFilter]
  );

  const hasFilters = Boolean(
    searchText || selectedDate || statusFilter || approveFilter
  );

  const handleResetFilters = () => {
    setSearchText("");
    setSelectedDate("");
    setShowDatePicker(false);
    setStatusFilter("");
    setApproveFilter("");
  };

  const secondaryActionClass =
    "inline-flex items-center gap-1.5 rounded-full border border-zinc-200/90 dark:border-zinc-800 bg-white dark:bg-[#121217] px-3.5 py-2 text-xs font-medium text-zinc-700 dark:text-zinc-300 hover:bg-zinc-100 dark:hover:bg-zinc-800/80 transition";

  const statTabs = [
    { key: "", label: "All Photos", count: counts.total, dot: "bg-zinc-400" },
    { key: "approved", label: "Live", count: counts.approved, dot: "bg-emerald-500" },
    { key: "pending", label: "Pending", count: counts.pending, dot: "bg-amber-500" },
    {
      key: "unapproved",
      label: "Rejected",
      count: counts.unapproved,
      dot: "bg-rose-500",
    },
  ];

  return (
    <MainLayout>
      <div className="space-y-8">
        {/* Clean Creator Studio Header */}
        <section className="rounded-3xl border border-zinc-200/80 dark:border-zinc-800/90 bg-white dark:bg-[#121217] overflow-hidden">
          <div className="h-20 sm:h-24 bg-gradient-to-r from-rose-50 via-pink-50/70 to-zinc-100/80 dark:from-rose-950/30 dark:via-pink-950/20 dark:to-zinc-900/60 border-b border-zinc-200/50 dark:border-zinc-800/60" />

          <div className="px-6 sm:px-8 pb-7">
            <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-5 -mt-10">
              <div className="flex flex-col sm:flex-row sm:items-end gap-4">
                {user?.profile_image ? (
                  <img
                    src={user.profile_image}
                    alt={user?.name || "Profile"}
                    className="w-20 h-20 rounded-full object-cover ring-4 ring-white dark:ring-[#121217] bg-zinc-100 dark:bg-zinc-900 shrink-0 shadow-sm"
                  />
                ) : (
                  <div className="w-20 h-20 rounded-full bg-gradient-to-tr from-rose-500 to-pink-500 text-white text-xl font-bold flex items-center justify-center ring-4 ring-white dark:ring-[#121217] shrink-0 shadow-sm">
                    {(user?.name || "U")[0].toUpperCase()}
                  </div>
                )}

                <div className="space-y-1 pb-0.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <h1 className="text-xl sm:text-2xl font-semibold tracking-tight text-zinc-900 dark:text-zinc-50">
                      {user?.name}
                    </h1>
                    <span className="px-2.5 py-0.5 rounded-full text-[11px] font-medium bg-pink-500/10 text-pink-600 dark:text-pink-400">
                      {user?.role}
                    </span>
                  </div>
                  <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-zinc-500 dark:text-zinc-400">
                    <span>{user?.email}</span>
                    {user?._id && (
                      <>
                        <span className="text-zinc-300 dark:text-zinc-700">
                          &middot;
                        </span>
                        <Link
                          to={`/profile/${user._id}`}
                          className="inline-flex items-center gap-1 font-medium text-pink-600 dark:text-pink-400 hover:underline"
                        >
                          <span>Public Profile</span>
                          <BiLinkExternal className="text-[11px]" />
                        </Link>
                      </>
                    )}
                  </div>
                </div>
              </div>

              {/* Clean Action Controls */}
              <div className="flex flex-wrap items-center gap-2">
                <Link
                  to="/create-post"
                  className="inline-flex items-center gap-1.5 rounded-full bg-gradient-to-r from-rose-500 to-pink-600 text-white px-4 py-2 text-xs font-semibold shadow-sm hover:opacity-95 transition"
                >
                  <BiPlus className="text-base" />
                  <span>Upload Photo</span>
                </Link>
                <Link to="/favourite" className={secondaryActionClass}>
                  <BiHeart className="text-rose-500" />
                  <span>Saved</span>
                </Link>
                <Link to="/setting" className={secondaryActionClass}>
                  <BiCog />
                  <span>Settings</span>
                </Link>
                {user?.role === "Admin" && (
                  <Link to="/admin/dashboard" className={secondaryActionClass}>
                    <BiData />
                    <span>Admin</span>
                  </Link>
                )}
                <button
                  type="button"
                  disabled={signingOut}
                  onClick={handleSignOut}
                  className="inline-flex items-center gap-1.5 rounded-full border border-zinc-200/90 dark:border-zinc-800 px-3.5 py-2 text-xs font-medium text-zinc-500 dark:text-zinc-400 hover:text-rose-600 dark:hover:text-rose-400 hover:border-rose-200 dark:hover:border-rose-900/60 hover:bg-rose-50/50 dark:hover:bg-rose-950/20 transition disabled:opacity-50"
                >
                  <BiLogOut />
                  <span>{signingOut ? "Signing out..." : "Sign Out"}</span>
                </button>
              </div>
            </div>
          </div>
        </section>

        {/* Overview Stat Tabs (Click to Filter by Review Status) */}
        <section
          aria-label="Photo status summary"
          className="grid grid-cols-2 sm:grid-cols-4 gap-3"
        >
          {statTabs.map((tab) => {
            const active = approveFilter === tab.key;
            return (
              <button
                key={tab.label}
                type="button"
                onClick={() => setApproveFilter(tab.key)}
                className={`text-left rounded-2xl p-4 border transition ${
                  active
                    ? "bg-white dark:bg-[#121217] border-zinc-900 dark:border-zinc-100 shadow-sm"
                    : "bg-white/70 dark:bg-[#121217]/70 border-zinc-200/80 dark:border-zinc-800/80 hover:border-zinc-300 dark:hover:border-zinc-700"
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-medium text-zinc-500 dark:text-zinc-400">
                    {tab.label}
                  </span>
                  <span className={`h-2 w-2 rounded-full ${tab.dot}`} />
                </div>
                <p className="mt-2 text-2xl font-semibold tracking-tight text-zinc-900 dark:text-zinc-50 tabular-nums">
                  {tab.count}
                </p>
              </button>
            );
          })}
        </section>

        {/* Minimal Search, Visibility & View Toolbar */}
        <section className="space-y-5">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
            <div className="relative flex-1 max-w-md">
              <BiSearch className="absolute left-3.5 top-1/2 -translate-y-1/2 text-zinc-400 text-base pointer-events-none" />
              <input
                type="text"
                aria-label="Search posts"
                placeholder="Search your photos, tags, or categories..."
                value={searchText}
                onChange={(e) => setSearchText(e.target.value)}
                className="w-full pl-10 pr-9 py-2.5 rounded-full text-sm bg-white dark:bg-[#121217] border border-zinc-200/80 dark:border-zinc-800/90 text-zinc-900 dark:text-zinc-100 placeholder-zinc-400 focus:outline-none focus:ring-2 focus:ring-pink-500/20 focus:border-pink-400/80 transition"
              />
              {searchText && (
                <button
                  type="button"
                  aria-label="Clear search"
                  onClick={() => setSearchText("")}
                  className="absolute right-3 top-1/2 -translate-y-1/2 h-5 w-5 rounded-full flex items-center justify-center text-zinc-400 hover:text-zinc-700 dark:hover:text-zinc-200 transition"
                >
                  <BiX className="text-base" />
                </button>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {/* Visibility Segmented Control */}
              <div
                role="group"
                aria-label="Filter by visibility"
                className="inline-flex items-center p-1 rounded-full bg-zinc-100/90 dark:bg-[#121217] border border-zinc-200/70 dark:border-zinc-800/90"
              >
                {[
                  { value: "", label: "All" },
                  { value: "active", label: "Active" },
                  { value: "inactive", label: "Drafts" },
                ].map((opt) => {
                  const active = statusFilter === opt.value;
                  return (
                    <button
                      key={opt.label}
                      type="button"
                      onClick={() => setStatusFilter(opt.value)}
                      className={`px-3 py-1 rounded-full text-xs font-medium transition ${
                        active
                          ? "bg-white dark:bg-zinc-800 text-zinc-900 dark:text-zinc-100 shadow-sm"
                          : "text-zinc-500 dark:text-zinc-400 hover:text-zinc-800 dark:hover:text-zinc-200"
                      }`}
                    >
                      {opt.label}
                    </button>
                  );
                })}
              </div>

              {/* Compact Date Filter */}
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
                    aria-label="Clear date filter"
                    onClick={() => {
                      setSelectedDate("");
                      setShowDatePicker(false);
                    }}
                    className="h-6 w-6 rounded-full flex items-center justify-center text-zinc-400 hover:text-zinc-700 dark:hover:text-zinc-200 transition"
                  >
                    <BiX className="text-base" />
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => setShowDatePicker(true)}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full text-xs font-medium bg-white dark:bg-[#121217] border border-zinc-200/80 dark:border-zinc-800/90 text-zinc-600 dark:text-zinc-300 hover:text-zinc-900 dark:hover:text-zinc-100 transition"
                >
                  <BiCalendar className="text-sm text-zinc-400" />
                  <span>Date</span>
                </button>
              )}

              {/* Grid / List View Switcher */}
              <div
                role="group"
                aria-label="Switch layout view"
                className="inline-flex items-center p-1 rounded-full bg-zinc-100/90 dark:bg-[#121217] border border-zinc-200/70 dark:border-zinc-800/90"
              >
                <button
                  type="button"
                  aria-label="Grid view"
                  onClick={() => setViewMode("grid")}
                  className={`h-7 w-7 rounded-full flex items-center justify-center transition ${
                    viewMode === "grid"
                      ? "bg-white dark:bg-zinc-800 text-zinc-900 dark:text-zinc-100 shadow-sm"
                      : "text-zinc-400 hover:text-zinc-700 dark:hover:text-zinc-200"
                  }`}
                >
                  <BiGridAlt className="text-sm" />
                </button>
                <button
                  type="button"
                  aria-label="List view"
                  onClick={() => setViewMode("list")}
                  className={`h-7 w-7 rounded-full flex items-center justify-center transition ${
                    viewMode === "list"
                      ? "bg-white dark:bg-zinc-800 text-zinc-900 dark:text-zinc-100 shadow-sm"
                      : "text-zinc-400 hover:text-zinc-700 dark:hover:text-zinc-200"
                  }`}
                >
                  <BiListUl className="text-base" />
                </button>
              </div>

              {hasFilters && (
                <button
                  type="button"
                  onClick={handleResetFilters}
                  className="text-xs font-medium text-zinc-400 hover:text-zinc-900 dark:hover:text-zinc-100 px-1 transition"
                >
                  Reset
                </button>
              )}
            </div>
          </div>

          {/* Studio Photo Content */}
          {loadingPosts ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
              {[0, 1, 2, 3, 4, 5].map((idx) => (
                <div
                  key={idx}
                  className="rounded-2xl border border-zinc-200/70 dark:border-zinc-800/80 bg-white dark:bg-[#121217] overflow-hidden"
                >
                  <div className="aspect-[4/3] bg-zinc-200/70 dark:bg-zinc-800/70 animate-pulse" />
                  <div className="p-4 space-y-2">
                    <div className="h-4 w-2/3 rounded bg-zinc-200/70 dark:bg-zinc-800/70 animate-pulse" />
                    <div className="h-3 w-1/3 rounded bg-zinc-200/50 dark:bg-zinc-800/50 animate-pulse" />
                  </div>
                </div>
              ))}
            </div>
          ) : errorPosts ? (
            <div className="rounded-3xl border border-rose-200/80 dark:border-rose-900/50 bg-rose-50/50 dark:bg-rose-950/20 p-10 text-center text-sm text-rose-600 dark:text-rose-400">
              {errorPosts}
            </div>
          ) : filteredPosts.length === 0 ? (
            <div className="py-20 px-6 text-center rounded-3xl border border-dashed border-zinc-200 dark:border-zinc-800/90 bg-white/60 dark:bg-[#121217]/60 space-y-3">
              <div className="mx-auto h-11 w-11 rounded-2xl bg-zinc-100 dark:bg-zinc-800/80 text-zinc-400 flex items-center justify-center text-xl">
                <BiImage />
              </div>
              <p className="text-sm font-semibold text-zinc-800 dark:text-zinc-200">
                {counts.total === 0 ? "Your studio is empty" : "No matching photos"}
              </p>
              <p className="text-xs text-zinc-500 dark:text-zinc-400 max-w-xs mx-auto">
                {counts.total === 0
                  ? "Share your first photograph to begin building your Picture Pink portfolio."
                  : "Try clearing your search or choosing another status filter."}
              </p>
              {counts.total === 0 ? (
                <Link
                  to="/create-post"
                  className="inline-flex items-center gap-1.5 mt-1 px-4 py-2 rounded-full text-xs font-semibold bg-gradient-to-r from-rose-500 to-pink-600 text-white shadow-sm hover:opacity-95 transition"
                >
                  <BiPlus className="text-base" />
                  <span>Upload Your First Photo</span>
                </Link>
              ) : (
                <button
                  type="button"
                  onClick={handleResetFilters}
                  className="inline-flex items-center mt-1 px-4 py-1.5 rounded-full text-xs font-medium bg-zinc-900 text-white dark:bg-white dark:text-zinc-900 hover:opacity-90 transition"
                >
                  Reset Filters
                </button>
              )}
            </div>
          ) : viewMode === "grid" ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
              {filteredPosts.map((item) => {
                const review = REVIEW_STYLE[item.approve] || REVIEW_STYLE.pending;
                return (
                  <article
                    key={item._id}
                    className="group rounded-2xl border border-zinc-200/80 dark:border-zinc-800/90 bg-white dark:bg-[#121217] overflow-hidden flex flex-col hover:border-zinc-300 dark:hover:border-zinc-700 hover:shadow-lg hover:shadow-black/5 dark:hover:shadow-black/30 transition"
                  >
                    <div className="relative aspect-[4/3] bg-zinc-100 dark:bg-[#0B0B0F] overflow-hidden">
                      <img
                        src={item.image}
                        alt={item.title}
                        loading="lazy"
                        decoding="async"
                        className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-[1.03]"
                      />
                      <div className="absolute top-3 left-3 flex items-center gap-1.5">
                        <span
                          className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-medium backdrop-blur-md ${review.overlayPill}`}
                        >
                          <span className={`h-1.5 w-1.5 rounded-full ${review.dot}`} />
                          {review.label}
                        </span>
                        {item.status === "inactive" && (
                          <span className="px-2.5 py-1 rounded-full text-[11px] font-medium bg-zinc-950/70 text-zinc-200 backdrop-blur-md border border-white/10">
                            Draft
                          </span>
                        )}
                      </div>
                    </div>

                    <div className="p-4 flex-1 flex flex-col justify-between gap-3">
                      <div className="space-y-1.5">
                        <div className="flex items-center justify-between gap-2">
                          <span className="px-2 py-0.5 rounded-full text-[10px] font-medium bg-pink-500/10 text-pink-600 dark:text-pink-400">
                            {item.category || "Other"}
                          </span>
                          <span className="text-[11px] text-zinc-400 dark:text-zinc-500">
                            {moment(item.createdAt).format("MMM D, YYYY")}
                          </span>
                        </div>

                        <h3 className="text-sm font-semibold text-zinc-900 dark:text-zinc-100 line-clamp-1">
                          {item.title}
                        </h3>
                        <p className="text-xs text-zinc-500 dark:text-zinc-400 line-clamp-2 leading-relaxed">
                          {item.description}
                        </p>

                        {Array.isArray(item.tags) && item.tags.length > 0 && (
                          <div className="flex flex-wrap gap-1 pt-1">
                            {item.tags.slice(0, 3).map((tag) => (
                              <span
                                key={tag}
                                className="text-[11px] text-zinc-400 dark:text-zinc-500"
                              >
                                #{tag}
                              </span>
                            ))}
                            {item.tags.length > 3 && (
                              <span className="text-[11px] text-zinc-400 dark:text-zinc-500">
                                +{item.tags.length - 3}
                              </span>
                            )}
                          </div>
                        )}

                        {item.approve === "unapproved" && item.rejectionReason && (
                          <p
                            className="mt-2 rounded-xl bg-rose-500/10 border border-rose-500/20 px-2.5 py-1.5 text-[11px] text-rose-600 dark:text-rose-400 line-clamp-2"
                            title={item.rejectionReason}
                          >
                            Note: {item.rejectionReason}
                          </p>
                        )}
                      </div>

                      <div className="pt-3 border-t border-zinc-100 dark:border-zinc-800/80 flex items-center justify-end gap-2">
                        <button
                          type="button"
                          aria-label={`Edit ${item.title}`}
                          onClick={() => handleEdit(item._id)}
                          className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-medium text-zinc-600 dark:text-zinc-300 hover:bg-zinc-100 dark:hover:bg-zinc-800 transition"
                        >
                          <BiEdit className="text-sm" />
                          <span>Edit</span>
                        </button>
                        <button
                          type="button"
                          aria-label={`Delete ${item.title}`}
                          onClick={() => handleDelete(item._id)}
                          className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-medium text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/40 transition"
                        >
                          <BiTrash className="text-sm" />
                          <span>Delete</span>
                        </button>
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>
          ) : (
            <div className="rounded-3xl border border-zinc-200/80 dark:border-zinc-800/90 bg-white dark:bg-[#121217] divide-y divide-zinc-100 dark:divide-zinc-800/80 overflow-hidden">
              {filteredPosts.map((item) => {
                const review = REVIEW_STYLE[item.approve] || REVIEW_STYLE.pending;
                return (
                  <div
                    key={item._id}
                    className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4 hover:bg-zinc-50/70 dark:hover:bg-zinc-800/25 transition"
                  >
                    <div className="flex items-center gap-3.5 min-w-0">
                      <img
                        src={item.image}
                        alt={item.title}
                        loading="lazy"
                        decoding="async"
                        className="w-14 h-14 rounded-xl object-cover shrink-0 bg-zinc-100 dark:bg-zinc-900"
                      />
                      <div className="min-w-0 space-y-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <h3 className="text-sm font-semibold text-zinc-900 dark:text-zinc-100 truncate">
                            {item.title}
                          </h3>
                          <span className="px-2 py-0.5 rounded-full text-[10px] font-medium bg-pink-500/10 text-pink-600 dark:text-pink-400">
                            {item.category || "Other"}
                          </span>
                        </div>
                        <p className="text-xs text-zinc-500 dark:text-zinc-400 truncate max-w-lg">
                          {item.description}
                        </p>
                        {item.approve === "unapproved" && item.rejectionReason && (
                          <p className="text-[11px] text-rose-600 dark:text-rose-400 truncate max-w-lg">
                            Note: {item.rejectionReason}
                          </p>
                        )}
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center justify-between sm:justify-end gap-3 shrink-0">
                      <div className="flex items-center gap-2">
                        <span className="text-xs text-zinc-400 dark:text-zinc-500 whitespace-nowrap">
                          {moment(item.createdAt).format("MMM D, YYYY")}
                        </span>
                        <span
                          className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-medium ${review.pill}`}
                        >
                          <span className={`h-1.5 w-1.5 rounded-full ${review.dot}`} />
                          {review.label}
                        </span>
                        {item.status === "inactive" && (
                          <span className="px-2.5 py-0.5 rounded-full text-[11px] font-medium bg-zinc-100 dark:bg-zinc-800 text-zinc-500 dark:text-zinc-400">
                            Draft
                          </span>
                        )}
                      </div>

                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          aria-label={`Edit ${item.title}`}
                          onClick={() => handleEdit(item._id)}
                          className="h-8 w-8 rounded-lg flex items-center justify-center text-zinc-500 hover:text-zinc-900 dark:hover:text-zinc-100 hover:bg-zinc-100 dark:hover:bg-zinc-800 transition"
                        >
                          <BiEdit className="text-base" />
                        </button>
                        <button
                          type="button"
                          aria-label={`Delete ${item.title}`}
                          onClick={() => handleDelete(item._id)}
                          className="h-8 w-8 rounded-lg flex items-center justify-center text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-950/40 transition"
                        >
                          <BiTrash className="text-base" />
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>
      </div>

      {/* Edit Modal */}
      {isEdit && (
        <div
          className="fixed inset-0 bg-black/75 backdrop-blur-sm flex items-center justify-center z-50 p-4"
          onClick={handleCloseModal}
        >
          <div
            className="bg-white dark:bg-[#121217] border border-zinc-200/80 dark:border-zinc-800 p-6 relative max-h-[90vh] overflow-y-auto w-full max-w-md rounded-3xl shadow-2xl space-y-5"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-semibold text-zinc-900 dark:text-zinc-100">
                Edit Photo
              </h2>
              <button
                type="button"
                aria-label="Close edit modal"
                onClick={handleCloseModal}
                className="h-8 w-8 rounded-full border border-zinc-200 dark:border-zinc-800 flex items-center justify-center text-zinc-400 hover:text-zinc-900 dark:hover:text-zinc-100 transition"
              >
                <FaTimes className="text-xs" />
              </button>
            </div>
            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <input
                  type="file"
                  name="image"
                  id="edit-post-image"
                  className="hidden"
                  accept="image/*"
                  onChange={handleImageChange}
                />
                <label
                  htmlFor="edit-post-image"
                  className="block cursor-pointer text-center rounded-2xl p-3 border-2 border-dashed border-zinc-200 dark:border-zinc-800 bg-zinc-50/70 dark:bg-[#0B0B0F] hover:border-pink-400 transition"
                >
                  {imagePreview ? (
                    <img
                      src={imagePreview}
                      alt="Post preview"
                      className="h-44 w-full object-contain mx-auto rounded-xl"
                    />
                  ) : (
                    <span className="text-xs font-medium text-pink-600 dark:text-pink-400">
                      Click to replace image
                    </span>
                  )}
                </label>
              </div>
              {uploadError ? (
                <p className="text-rose-600 text-xs">{uploadError}</p>
              ) : uploading ? (
                <div className="space-y-1">
                  <div className="flex justify-between text-xs text-zinc-500">
                    <span>Uploading</span>
                    <span>{uploadProgress}%</span>
                  </div>
                  <div className="overflow-hidden h-1.5 rounded-full bg-zinc-200 dark:bg-zinc-800">
                    <div
                      style={{ width: `${uploadProgress}%` }}
                      className="h-full bg-gradient-to-r from-rose-500 to-pink-600 transition-all"
                    />
                  </div>
                </div>
              ) : uploadProgress === 100 ? (
                <p className="text-emerald-600 dark:text-emerald-400 text-xs">
                  Image uploaded!
                </p>
              ) : null}

              <div>
                <label
                  className="block text-xs font-medium text-zinc-600 dark:text-zinc-400 mb-1"
                  htmlFor="edit-title"
                >
                  Title
                </label>
                <input
                  type="text"
                  name="title"
                  id="edit-title"
                  value={formData.title}
                  onChange={handleChange}
                  required
                  className={fieldClass}
                />
              </div>
              <div>
                <label
                  className="block text-xs font-medium text-zinc-600 dark:text-zinc-400 mb-1"
                  htmlFor="edit-description"
                >
                  Description
                </label>
                <textarea
                  name="description"
                  id="edit-description"
                  rows={3}
                  value={formData.description}
                  onChange={handleChange}
                  required
                  className={fieldClass}
                />
              </div>
              <PostMetadataFields
                key={selectedPost?._id || "edit-meta"}
                idPrefix="edit-post"
                category={formData.category}
                tags={formData.tags}
                credit={formData.credit}
                sourceUrl={formData.source_url}
                portfolioUrl={formData.portfolio_url}
                onFieldChange={handleChange}
                onTagsChange={(nextTags) => {
                  setError("");
                  setFormData((prev) => ({ ...prev, tags: nextTags }));
                }}
              />
              <div>
                <label
                  className="block text-xs font-medium text-zinc-600 dark:text-zinc-400 mb-1"
                  htmlFor="edit-status"
                >
                  Visibility
                </label>
                <select
                  name="status"
                  id="edit-status"
                  value={formData.status}
                  onChange={handleChange}
                  className={fieldClass}
                >
                  <option value="active">Active</option>
                  <option value="inactive">Draft / Inactive</option>
                </select>
              </div>
              {selectedPost?.approve === "approved" && user?.role !== "Admin" && (
                <p className="text-xs text-amber-600 dark:text-amber-400 bg-amber-500/10 border border-amber-500/20 rounded-xl px-3 py-2">
                  Note: Editing the title, description, image, category, tags, or attribution links of an approved photo returns it to pending review.
                </p>
              )}
              {error && <p className="text-rose-600 text-xs">{error}</p>}
              <div className="flex items-center justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={handleCloseModal}
                  className="px-4 py-2 rounded-xl border border-zinc-200 dark:border-zinc-800 text-xs font-medium text-zinc-600 dark:text-zinc-300 hover:bg-zinc-100 dark:hover:bg-zinc-800 transition"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={loading || uploading}
                  className="px-4 py-2 rounded-xl bg-gradient-to-r from-rose-500 to-pink-600 text-white text-xs font-semibold shadow-sm hover:opacity-95 disabled:opacity-50 transition"
                >
                  {loading ? "Saving..." : "Save Changes"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Delete Modal */}
      {isDelete && (
        <div
          className="fixed inset-0 bg-black/75 backdrop-blur-sm flex items-center justify-center z-50 p-4"
          onClick={handleCloseModal}
        >
          <div
            className="bg-white dark:bg-[#121217] border border-zinc-200/80 dark:border-zinc-800 p-6 relative w-full max-w-sm rounded-3xl shadow-2xl space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-semibold text-zinc-900 dark:text-zinc-100">
                Delete Photo
              </h2>
              <button
                type="button"
                aria-label="Close delete modal"
                onClick={handleCloseModal}
                className="h-8 w-8 rounded-full border border-zinc-200 dark:border-zinc-800 flex items-center justify-center text-zinc-400 hover:text-zinc-900 dark:hover:text-zinc-100 transition"
              >
                <FaTimes className="text-xs" />
              </button>
            </div>
            <p className="text-sm text-zinc-600 dark:text-zinc-400 leading-relaxed">
              Are you sure you want to delete &quot;{selectedPost?.title}&quot;? This
              action cannot be undone.
            </p>
            {error && <p className="text-rose-600 text-xs">{error}</p>}
            <div className="flex items-center justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={handleCloseModal}
                className="px-4 py-2 rounded-xl border border-zinc-200 dark:border-zinc-800 text-xs font-medium text-zinc-600 dark:text-zinc-300 hover:bg-zinc-100 dark:hover:bg-zinc-800 transition"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={loading}
                onClick={handleConfirmDelete}
                className="px-4 py-2 rounded-xl bg-rose-600 text-white text-xs font-semibold hover:bg-rose-700 disabled:opacity-50 transition"
              >
                {loading ? "Deleting..." : "Delete"}
              </button>
            </div>
          </div>
        </div>
      )}
    </MainLayout>
  );
};

export default AccountPage;
