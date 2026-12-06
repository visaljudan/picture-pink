import { useEffect, useMemo, useState } from "react";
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
import {
  BiData,
  BiEdit,
  BiHeart,
  BiLogOut,
  BiPlus,
  BiSearch,
  BiCog,
  BiTrash,
} from "react-icons/bi";
import moment from "moment";

const fieldClass =
  "w-full rounded-xl px-3.5 py-2 text-sm bg-zinc-50 dark:bg-[#0B0B0F] border border-zinc-200/80 dark:border-zinc-800 text-zinc-900 dark:text-zinc-100 placeholder-zinc-400 focus:bg-white dark:focus:bg-[#14141A] focus:outline-none focus:ring-2 focus:ring-pink-500/25 focus:border-pink-400 transition";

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
    status: "active",
    image: "",
  });
  const [searchText, setSearchText] = useState("");
  const [selectedDate, setSelectedDate] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [approveFilter, setApproveFilter] = useState("");

  useBodyScrollLock(isEdit || isDelete);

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
    if (!selectedPost?._id || uploading) return;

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
    if (!selectedPost?._id) return;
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

  const handleCloseModal = () => {
    setIsEdit(false);
    setIsDelete(false);
    setSelectedPost(null);
    setError("");
    resetUploadState();
  };

  useEffect(() => {
    if (user?._id) {
      fetchPostsByUserID(user);
    }
  }, [user, fetchPostsByUserID]);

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

  const actionPillClass =
    "inline-flex items-center gap-1.5 rounded-full border border-zinc-200/80 dark:border-zinc-800 bg-zinc-50 dark:bg-[#0B0B0F] px-3.5 py-1.5 text-xs font-medium text-zinc-700 dark:text-zinc-300 hover:bg-zinc-100 dark:hover:bg-zinc-800 transition";

  return (
    <MainLayout>
      <div className="space-y-6">
        {/* Profile Header Card */}
        <div className="rounded-3xl border border-zinc-200/80 dark:border-zinc-800 bg-white dark:bg-[#14141A] p-6 sm:p-8 flex flex-col sm:flex-row items-center justify-between gap-6">
          <div className="flex flex-col sm:flex-row items-center gap-4 text-center sm:text-left">
            <img
              src={user?.profile_image}
              alt={user?.name || "Profile"}
              className="rounded-full w-20 h-20 object-cover ring-4 ring-pink-500/15"
            />
            <div>
              <h1 className="text-xl font-bold tracking-tight text-zinc-900 dark:text-zinc-100">
                {user?.name}
              </h1>
              <p className="text-xs text-zinc-500 dark:text-zinc-400">
                {user?.email}
              </p>
              <span className="inline-block mt-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-pink-500/10 text-pink-600 dark:text-pink-400">
                {user?.role}
              </span>
            </div>
          </div>

          <div className="flex flex-wrap justify-center sm:justify-end gap-2">
            {user?.role === "Admin" && (
              <Link to="/admin/dashboard" className={actionPillClass}>
                <BiData />
                <span>Admin</span>
              </Link>
            )}
            <Link to="/setting" className={actionPillClass}>
              <BiCog />
              <span>Settings</span>
            </Link>
            <Link to="/favourite" className={actionPillClass}>
              <BiHeart />
              <span>Favourites</span>
            </Link>
            <Link
              to="/create-post"
              className="inline-flex items-center gap-1 rounded-full bg-gradient-to-r from-rose-500 to-pink-600 text-white px-3.5 py-1.5 text-xs font-semibold shadow-sm hover:opacity-95 transition"
            >
              <BiPlus className="text-sm" />
              <span>Create Post</span>
            </Link>
            <button
              type="button"
              disabled={signingOut}
              onClick={handleSignOut}
              className="inline-flex items-center gap-1.5 rounded-full border border-rose-200 dark:border-rose-900/60 bg-rose-50/70 dark:bg-rose-950/30 px-3.5 py-1.5 text-xs font-medium text-rose-600 dark:text-rose-400 hover:bg-rose-100 dark:hover:bg-rose-950/60 transition disabled:opacity-50"
            >
              <BiLogOut />
              <span>{signingOut ? "Signing out..." : "Sign Out"}</span>
            </button>
          </div>
        </div>

        {/* Filter Row */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          <div className="relative">
            <BiSearch className="absolute left-3.5 top-1/2 -translate-y-1/2 text-zinc-400" />
            <input
              type="text"
              aria-label="Search posts"
              placeholder="Search by ID, title, description..."
              value={searchText}
              onChange={(e) => setSearchText(e.target.value)}
              className={`${fieldClass} pl-9 bg-white dark:bg-[#14141A]`}
            />
          </div>
          <input
            type="date"
            aria-label="Filter by date"
            value={selectedDate}
            onChange={(e) => setSelectedDate(e.target.value)}
            className={`${fieldClass} bg-white dark:bg-[#14141A]`}
          />
          <select
            aria-label="Filter by status"
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className={`${fieldClass} bg-white dark:bg-[#14141A]`}
          >
            <option value="">All Statuses</option>
            <option value="active">Active</option>
            <option value="inactive">Inactive</option>
          </select>
          <select
            aria-label="Filter by approval status"
            value={approveFilter}
            onChange={(e) => setApproveFilter(e.target.value)}
            className={`${fieldClass} bg-white dark:bg-[#14141A]`}
          >
            <option value="">All Approvals</option>
            <option value="approved">Approved</option>
            <option value="pending">Pending</option>
            <option value="unapproved">Unapproved</option>
          </select>
        </div>

        {/* Posts Table Card */}
        <div className="rounded-3xl border border-zinc-200/80 dark:border-zinc-800 bg-white dark:bg-[#14141A] overflow-hidden">
          <div className="overflow-x-auto">
            <table className="min-w-full text-left text-sm">
              <thead className="border-b border-zinc-200/80 dark:border-zinc-800 text-xs text-zinc-500 dark:text-zinc-400">
                <tr>
                  <th className="py-3.5 px-4 font-medium">Photo</th>
                  <th className="py-3.5 px-4 font-medium">Description</th>
                  <th className="py-3.5 px-4 font-medium">Date</th>
                  <th className="py-3.5 px-4 font-medium">Status</th>
                  <th className="py-3.5 px-4 font-medium">Review</th>
                  <th className="py-3.5 px-4 font-medium text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-100 dark:divide-zinc-800/70">
                {loadingPosts ? (
                  <tr>
                    <td colSpan={6} className="py-10 text-center text-sm text-zinc-500">
                      Loading your posts...
                    </td>
                  </tr>
                ) : errorPosts ? (
                  <tr>
                    <td colSpan={6} className="py-10 text-center text-sm text-rose-500">
                      {errorPosts}
                    </td>
                  </tr>
                ) : filteredPosts.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="py-10 text-center text-sm text-zinc-500">
                      No posts found.
                    </td>
                  </tr>
                ) : (
                  filteredPosts.map((item) => (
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
                      <td className="py-3 px-4 text-xs text-zinc-500 dark:text-zinc-400 whitespace-nowrap">
                        {moment(item.createdAt).format("MMM D, YYYY")}
                      </td>
                      <td className="py-3 px-4">
                        <span
                          className={`inline-block px-2.5 py-0.5 text-[11px] font-semibold rounded-full ${
                            item.status === "active"
                              ? "bg-emerald-500/15 text-emerald-600 dark:text-emerald-400"
                              : "bg-zinc-200/80 dark:bg-zinc-800 text-zinc-600 dark:text-zinc-400"
                          }`}
                        >
                          {String(item.status || "").toUpperCase()}
                        </span>
                      </td>
                      <td className="py-3 px-4">
                        <span
                          className={`inline-block px-2.5 py-0.5 text-[11px] font-semibold rounded-full ${
                            item.approve === "approved"
                              ? "bg-emerald-500/15 text-emerald-600 dark:text-emerald-400"
                              : item.approve === "pending"
                                ? "bg-amber-500/15 text-amber-600 dark:text-amber-400"
                                : "bg-rose-500/15 text-rose-600 dark:text-rose-400"
                          }`}
                        >
                          {String(item.approve || "").toUpperCase()}
                        </span>
                      </td>
                      <td className="py-3 px-4 text-right whitespace-nowrap space-x-1.5">
                        <button
                          type="button"
                          aria-label={`Edit ${item.title}`}
                          onClick={() => handleEdit(item._id)}
                          className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-zinc-200 dark:border-zinc-800 text-zinc-600 dark:text-zinc-300 hover:bg-zinc-100 dark:hover:bg-zinc-800 transition"
                        >
                          <BiEdit className="text-base" />
                        </button>
                        <button
                          type="button"
                          aria-label={`Delete ${item.title}`}
                          onClick={() => handleDelete(item._id)}
                          className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-rose-200 dark:border-rose-900/60 text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/50 transition"
                        >
                          <BiTrash className="text-base" />
                        </button>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      {/* Edit Modal */}
      {isEdit && (
        <div
          className="fixed inset-0 bg-black/70 backdrop-blur-sm flex items-center justify-center z-50 p-4"
          onClick={handleCloseModal}
        >
          <div
            className="bg-white dark:bg-[#14141A] border border-zinc-200/80 dark:border-zinc-800 p-6 relative max-h-[90vh] overflow-y-auto w-full max-w-md rounded-3xl shadow-2xl space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-bold text-zinc-900 dark:text-zinc-100">
                Edit Photo
              </h2>
              <button
                type="button"
                aria-label="Close edit modal"
                onClick={handleCloseModal}
                className="h-8 w-8 rounded-full border border-zinc-200 dark:border-zinc-800 flex items-center justify-center text-zinc-500 hover:text-zinc-900 dark:hover:text-zinc-100"
              >
                <FaTimes />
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
                  className="block cursor-pointer text-center rounded-2xl p-3 border-2 border-dashed border-pink-300 dark:border-zinc-700 bg-rose-50/40 dark:bg-[#0B0B0F] hover:border-pink-400 transition"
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
              <div>
                <label
                  className="block text-xs font-medium text-zinc-600 dark:text-zinc-400 mb-1"
                  htmlFor="edit-status"
                >
                  Status
                </label>
                <select
                  name="status"
                  id="edit-status"
                  value={formData.status}
                  onChange={handleChange}
                  className={fieldClass}
                >
                  <option value="active">Active</option>
                  <option value="inactive">Inactive</option>
                </select>
              </div>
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
                  type="submit"
                  disabled={loading || uploading}
                  className="px-4 py-2 rounded-xl bg-gradient-to-r from-rose-500 to-pink-600 text-white text-xs font-semibold shadow-sm hover:opacity-95 disabled:opacity-50"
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
          className="fixed inset-0 bg-black/70 backdrop-blur-sm flex items-center justify-center z-50 p-4"
          onClick={handleCloseModal}
        >
          <div
            className="bg-white dark:bg-[#14141A] border border-zinc-200/80 dark:border-zinc-800 p-6 relative w-full max-w-sm rounded-3xl shadow-2xl space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-bold text-zinc-900 dark:text-zinc-100">
                Delete Photo
              </h2>
              <button
                type="button"
                aria-label="Close delete modal"
                onClick={handleCloseModal}
                className="h-8 w-8 rounded-full border border-zinc-200 dark:border-zinc-800 flex items-center justify-center text-zinc-500"
              >
                <FaTimes />
              </button>
            </div>
            <p className="text-sm text-zinc-600 dark:text-zinc-400">
              Are you sure you want to delete &quot;{selectedPost?.title}&quot;? This
              action cannot be undone.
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
                disabled={loading}
                onClick={handleConfirmDelete}
                className="px-4 py-2 rounded-xl bg-rose-600 text-white text-xs font-semibold hover:bg-rose-700 disabled:opacity-50"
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
