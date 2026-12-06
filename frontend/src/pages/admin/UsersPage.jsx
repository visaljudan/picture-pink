import { useMemo, useState } from "react";
import AdminLayout from "../../layouts/AdminLayout";
import { BiEdit, BiSearch, BiTrash } from "react-icons/bi";
import { FaTimes } from "react-icons/fa";
import { useUsersHook } from "../../hooks/useUsers";
import { useImageUpload } from "../../hooks/useImageUpload";
import { useBodyScrollLock } from "../../hooks/useBodyScrollLock";
import axios, { getApiErrorMessage } from "../../api/axios";
import { useDispatch, useSelector } from "react-redux";
import {
  updateFailure,
  updateStart,
  updateSuccess,
} from "../../app/user/userSlice";
import { filterAndSortUsers } from "../../utils/filters";

const fieldClass =
  "w-full rounded-xl px-3.5 py-2 text-sm bg-zinc-50 dark:bg-[#0B0B0F] border border-zinc-200/80 dark:border-zinc-800 text-zinc-900 dark:text-zinc-100 placeholder-zinc-400 focus:bg-white dark:focus:bg-[#14141A] focus:outline-none focus:ring-2 focus:ring-pink-500/25 focus:border-pink-400 transition";

const UsersPage = () => {
  const { currentUser } = useSelector((state) => state.user);
  const user = currentUser?.data;
  const dispatch = useDispatch();
  const { users, loading: userLoading, error: userError } = useUsersHook();
  const {
    uploadImage,
    uploadProgress,
    uploadError,
    uploading,
    resetUploadState,
  } = useImageUpload("profiles");

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [isEdit, setIsEdit] = useState(false);
  const [isDelete, setIsDelete] = useState(false);
  const [selectedUser, setSelectedUser] = useState(null);
  const [imagePreview, setImagePreview] = useState(null);
  const [formData, setFormData] = useState({
    name: "",
    email: "",
    profile_image: "",
  });
  const [searchQuery, setSearchQuery] = useState("");

  useBodyScrollLock(isEdit || isDelete);

  const handleEdit = (id) => {
    const target = users.find((item) => item._id === id);
    if (!target) return;
    setSelectedUser(target);
    setFormData({
      name: target.name || "",
      email: target.email || "",
      profile_image: target.profile_image || "",
    });
    setImagePreview(target.profile_image || null);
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
        profile_image: downloadURL,
      }));
    });
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!selectedUser?._id || uploading) return;

    const isSelf = selectedUser._id === user?._id;
    if (isSelf) {
      dispatch(updateStart());
    }

    setLoading(true);
    setError("");
    try {
      const response = await axios.put(`/users/${selectedUser._id}`, formData);
      if (isSelf) {
        dispatch(updateSuccess(response.data));
      }
      handleCloseModal();
    } catch (err) {
      const message = getApiErrorMessage(err, "Failed to update user.");
      if (isSelf) {
        dispatch(updateFailure(message));
      }
      setError(message);
    } finally {
      setLoading(false);
    }
  };

  const handleDelete = (id) => {
    const target = users.find((item) => item._id === id);
    if (!target) return;
    setSelectedUser(target);
    setError("");
    setIsDelete(true);
  };

  const handleConfirmDelete = async () => {
    if (!selectedUser?._id) return;
    setLoading(true);
    setError("");
    try {
      await axios.delete(`/users/${selectedUser._id}`);
      handleCloseModal();
    } catch (err) {
      setError(getApiErrorMessage(err, "Failed to delete user."));
    } finally {
      setLoading(false);
    }
  };

  const handleCloseModal = () => {
    setIsEdit(false);
    setIsDelete(false);
    setSelectedUser(null);
    setError("");
    resetUploadState();
  };

  const filteredUsers = useMemo(
    () => filterAndSortUsers(users, { searchText: searchQuery }),
    [users, searchQuery]
  );

  return (
    <AdminLayout page="users">
      <div className="space-y-6">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-zinc-900 dark:text-zinc-100">
            Users
          </h1>
          <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-0.5">
            {filteredUsers.length} registered {filteredUsers.length === 1 ? "member" : "members"}
          </p>
        </div>

        <div className="relative max-w-md">
          <BiSearch className="absolute left-3.5 top-1/2 -translate-y-1/2 text-zinc-400" />
          <input
            type="text"
            aria-label="Search users"
            placeholder="Search by ID, name, or email..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className={`${fieldClass} pl-9 bg-white dark:bg-[#14141A]`}
          />
        </div>

        <div className="rounded-3xl border border-zinc-200/80 dark:border-zinc-800 bg-white dark:bg-[#14141A] overflow-hidden">
          <div className="overflow-x-auto">
            <table className="min-w-full text-left text-sm">
              <thead className="border-b border-zinc-200/80 dark:border-zinc-800 text-xs text-zinc-500 dark:text-zinc-400">
                <tr>
                  <th className="py-3.5 px-4 font-medium">Member</th>
                  <th className="py-3.5 px-4 font-medium">Role</th>
                  <th className="py-3.5 px-4 font-medium">Email</th>
                  <th className="py-3.5 px-4 font-medium text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-100 dark:divide-zinc-800/70">
                {userLoading ? (
                  <tr>
                    <td className="py-10 text-center text-sm text-zinc-500" colSpan={4}>
                      Loading users...
                    </td>
                  </tr>
                ) : userError ? (
                  <tr>
                    <td className="py-10 text-center text-sm text-rose-500" colSpan={4}>
                      {userError}
                    </td>
                  </tr>
                ) : filteredUsers.length === 0 ? (
                  <tr>
                    <td className="py-10 text-center text-sm text-zinc-500" colSpan={4}>
                      No users found.
                    </td>
                  </tr>
                ) : (
                  filteredUsers.map((item) => (
                    <tr
                      key={item._id}
                      className="hover:bg-zinc-50/80 dark:hover:bg-zinc-800/30 transition"
                    >
                      <td className="py-3 px-4">
                        <div className="flex items-center gap-3">
                          <img
                            src={item.profile_image}
                            alt={item.name || "User"}
                            className="w-10 h-10 object-cover rounded-full ring-2 ring-pink-500/15 shrink-0"
                          />
                          <div>
                            <p className="font-semibold text-zinc-900 dark:text-zinc-100">
                              {item.name}
                            </p>
                            <p className="text-[11px] text-zinc-400 font-mono">
                              {item._id}
                            </p>
                          </div>
                        </div>
                      </td>
                      <td className="py-3 px-4">
                        <span
                          className={`inline-block px-2.5 py-0.5 text-[11px] font-semibold rounded-full ${
                            item.role === "Admin"
                              ? "bg-pink-500/15 text-pink-600 dark:text-pink-400"
                              : "bg-zinc-200/80 dark:bg-zinc-800 text-zinc-600 dark:text-zinc-300"
                          }`}
                        >
                          {item.role}
                        </span>
                      </td>
                      <td className="py-3 px-4 text-xs text-zinc-600 dark:text-zinc-300">
                        {item.email}
                      </td>
                      <td className="py-3 px-4 text-right whitespace-nowrap space-x-1.5">
                        <button
                          type="button"
                          aria-label={`Edit ${item.name}`}
                          onClick={() => handleEdit(item._id)}
                          className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-zinc-200 dark:border-zinc-800 text-zinc-600 dark:text-zinc-300 hover:bg-zinc-100 dark:hover:bg-zinc-800 transition"
                        >
                          <BiEdit className="text-base" />
                        </button>
                        <button
                          type="button"
                          aria-label={`Delete ${item.name}`}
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
                Edit User
              </h2>
              <button
                type="button"
                aria-label="Close edit modal"
                onClick={handleCloseModal}
                className="h-8 w-8 rounded-full border border-zinc-200 dark:border-zinc-800 flex items-center justify-center text-zinc-500"
              >
                <FaTimes />
              </button>
            </div>
            {error && <p className="text-rose-600 text-xs">{error}</p>}
            <form onSubmit={handleSubmit} className="space-y-4">
              <div className="flex flex-col items-center gap-2">
                <input
                  type="file"
                  name="image"
                  id="edit-user-image"
                  className="hidden"
                  accept="image/*"
                  onChange={handleImageChange}
                />
                <label htmlFor="edit-user-image" className="cursor-pointer">
                  {imagePreview ? (
                    <img
                      src={imagePreview}
                      alt="Profile preview"
                      className="h-24 w-24 object-cover rounded-full ring-4 ring-pink-500/15 hover:opacity-80 transition"
                    />
                  ) : (
                    <div className="h-24 w-24 rounded-full bg-zinc-100 dark:bg-zinc-800 flex items-center justify-center text-xs text-zinc-500">
                      Upload
                    </div>
                  )}
                </label>
              </div>
              {uploadError ? (
                <p className="text-rose-600 text-xs text-center">{uploadError}</p>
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
              ) : null}

              <div>
                <label
                  className="block text-xs font-medium text-zinc-600 dark:text-zinc-400 mb-1"
                  htmlFor="edit-user-name"
                >
                  Name
                </label>
                <input
                  type="text"
                  name="name"
                  id="edit-user-name"
                  value={formData.name}
                  onChange={handleChange}
                  required
                  className={fieldClass}
                />
              </div>
              <div>
                <label
                  className="block text-xs font-medium text-zinc-600 dark:text-zinc-400 mb-1"
                  htmlFor="edit-user-email"
                >
                  Email
                </label>
                <input
                  type="email"
                  name="email"
                  id="edit-user-email"
                  value={formData.email}
                  onChange={handleChange}
                  required
                  className={fieldClass}
                />
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={handleCloseModal}
                  className="px-4 py-2 rounded-xl border border-zinc-200 dark:border-zinc-800 text-xs font-medium text-zinc-600 dark:text-zinc-300"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 rounded-xl bg-gradient-to-r from-rose-500 to-pink-600 text-white text-xs font-semibold hover:opacity-95 disabled:opacity-50"
                  disabled={loading || uploading}
                >
                  {loading ? "Updating..." : "Update"}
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
                Delete User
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
              Are you sure you want to delete {selectedUser?.name}? Their posts
              and saves will also be removed.
            </p>
            {error && <p className="text-rose-600 text-xs">{error}</p>}
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={handleCloseModal}
                className="px-4 py-2 rounded-xl border border-zinc-200 dark:border-zinc-800 text-xs font-medium text-zinc-600 dark:text-zinc-300"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleConfirmDelete}
                className="px-4 py-2 rounded-xl bg-rose-600 text-white text-xs font-semibold hover:bg-rose-700 disabled:opacity-50"
                disabled={loading}
              >
                {loading ? "Deleting..." : "Delete"}
              </button>
            </div>
          </div>
        </div>
      )}
    </AdminLayout>
  );
};

export default UsersPage;
