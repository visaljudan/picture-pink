import { useEffect, useState } from "react";
import MainLayout from "../../layouts/MainLayout";
import { FaEye, FaEyeSlash } from "react-icons/fa";
import { useNavigate } from "react-router-dom";
import { useDispatch, useSelector } from "react-redux";
import axios, { getApiErrorMessage } from "../../api/axios";
import { useImageUpload } from "../../hooks/useImageUpload";
import {
  updateFailure,
  updateStart,
  updateSuccess,
} from "../../app/user/userSlice";

const fieldClass =
  "w-full rounded-xl px-3.5 py-2.5 text-sm bg-zinc-50 dark:bg-[#0B0B0F] border border-zinc-200/80 dark:border-zinc-800 text-zinc-900 dark:text-zinc-100 placeholder-zinc-400 focus:bg-white dark:focus:bg-[#14141A] focus:outline-none focus:ring-2 focus:ring-pink-500/25 focus:border-pink-400 transition";

const SettingPage = () => {
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const { currentUser, loading } = useSelector((state) => state.user);
  const user = currentUser?.data;
  const { uploadImage, uploadProgress, uploadError, uploading } =
    useImageUpload("profiles");

  const [error, setError] = useState("");
  const [imagePreview, setImagePreview] = useState(user?.profile_image || null);
  const [showPassword, setShowPassword] = useState(false);
  const [formData, setFormData] = useState({
    name: user?.name || "",
    email: user?.email || "",
    profile_image: user?.profile_image || "",
    password: "",
  });

  useEffect(() => {
    setImagePreview(user?.profile_image || null);
  }, [user?.profile_image]);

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
    if (!user?._id || uploading) return;

    setError("");
    dispatch(updateStart());
    try {
      const response = await axios.put(`/users/${user._id}`, formData);
      dispatch(updateSuccess(response.data));
      navigate("/account");
    } catch (err) {
      const message = getApiErrorMessage(err, "Failed to update profile.");
      dispatch(updateFailure(message));
      setError(message);
    }
  };

  return (
    <MainLayout>
      <div className="w-full space-y-6">
        <div className="space-y-1">
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-zinc-900 dark:text-zinc-100">
            Profile Settings
          </h1>
          <p className="text-sm text-zinc-500 dark:text-zinc-400">
            Update your avatar, display name, email, or password.
          </p>
        </div>

        <form
          onSubmit={handleSubmit}
          className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start"
        >
          {/* Avatar Card */}
          <div className="lg:col-span-4 rounded-3xl border border-zinc-200/80 dark:border-zinc-800 bg-white dark:bg-[#14141A] shadow-sm p-6 sm:p-8 flex flex-col items-center text-center gap-4">
            <input
              type="file"
              name="profile_image"
              id="profile_image"
              className="hidden"
              accept="image/*"
              onChange={handleImageChange}
            />
            <label
              htmlFor="profile_image"
              className="group relative cursor-pointer"
            >
              {imagePreview ? (
                <img
                  src={imagePreview}
                  alt="Profile preview"
                  className="h-28 w-28 object-cover rounded-full ring-4 ring-pink-500/15 group-hover:opacity-80 transition"
                />
              ) : (
                <div className="h-28 w-28 rounded-full bg-zinc-100 dark:bg-zinc-800 flex items-center justify-center text-xs text-zinc-500">
                  Upload
                </div>
              )}
            </label>
            <div className="space-y-1">
              <p className="font-semibold text-sm text-zinc-900 dark:text-zinc-100">
                {formData.name || user?.name}
              </p>
              <label
                htmlFor="profile_image"
                className="inline-block cursor-pointer text-xs text-pink-600 dark:text-pink-400 font-medium hover:underline"
              >
                Click photo to change avatar
              </label>
              <p className="text-[11px] text-zinc-500 dark:text-zinc-400">
                PNG, JPG, or WEBP up to 2MB
              </p>
            </div>

            {uploadError ? (
              <p className="text-rose-600 text-xs">{uploadError}</p>
            ) : uploading ? (
              <div className="w-full space-y-1">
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
                Avatar updated!
              </p>
            ) : null}
          </div>

          {/* Account Details Card */}
          <div className="lg:col-span-8 rounded-3xl border border-zinc-200/80 dark:border-zinc-800 bg-white dark:bg-[#14141A] shadow-sm p-6 sm:p-8 space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label
                  className="block text-xs font-medium text-zinc-600 dark:text-zinc-400 mb-1.5"
                  htmlFor="name"
                >
                  Name
                </label>
                <input
                  type="text"
                  name="name"
                  id="name"
                  value={formData.name}
                  onChange={handleChange}
                  required
                  className={fieldClass}
                />
              </div>

              <div>
                <label
                  className="block text-xs font-medium text-zinc-600 dark:text-zinc-400 mb-1.5"
                  htmlFor="email"
                >
                  Email
                </label>
                <input
                  type="email"
                  name="email"
                  id="email"
                  value={formData.email}
                  onChange={handleChange}
                  required
                  className={fieldClass}
                />
              </div>
            </div>

            <div>
              <label
                className="block text-xs font-medium text-zinc-600 dark:text-zinc-400 mb-1.5"
                htmlFor="password"
              >
                New Password (optional)
              </label>
              <div className="relative">
                <input
                  type={showPassword ? "text" : "password"}
                  name="password"
                  id="password"
                  autoComplete="new-password"
                  placeholder="Leave blank to keep current password"
                  value={formData.password}
                  onChange={handleChange}
                  className={`${fieldClass} pr-10`}
                />
                <button
                  type="button"
                  aria-label={showPassword ? "Hide password" : "Show password"}
                  onClick={() => setShowPassword((prev) => !prev)}
                  className="absolute inset-y-0 right-0 pr-3.5 flex items-center text-zinc-400 hover:text-zinc-600 dark:hover:text-zinc-200"
                >
                  {showPassword ? <FaEyeSlash /> : <FaEye />}
                </button>
              </div>
            </div>

            {error && (
              <p className="text-xs text-rose-600 dark:text-rose-400">{error}</p>
            )}

            <div className="pt-2 flex justify-end">
              <button
                type="submit"
                disabled={loading || uploading}
                className="w-full sm:w-auto px-6 py-2.5 rounded-xl bg-gradient-to-r from-rose-500 to-pink-600 text-white text-sm font-semibold shadow-sm hover:opacity-95 transition disabled:opacity-50"
              >
                {loading ? "Saving..." : "Save Changes"}
              </button>
            </div>
          </div>
        </form>
      </div>
    </MainLayout>
  );
};

export default SettingPage;
