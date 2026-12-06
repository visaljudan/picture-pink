import { useState } from "react";
import MainLayout from "../../layouts/MainLayout";
import { useSelector } from "react-redux";
import axios, { getApiErrorMessage } from "../../api/axios";
import { useImageUpload } from "../../hooks/useImageUpload";
import { useNavigate } from "react-router-dom";
import { BiCloudUpload } from "react-icons/bi";
import PostMetadataFields from "../../components/PostMetadataFields";

const fieldClass =
  "w-full rounded-xl px-3.5 py-2.5 text-sm bg-zinc-50 dark:bg-[#0B0B0F] border border-zinc-200/80 dark:border-zinc-800 text-zinc-900 dark:text-zinc-100 placeholder-zinc-400 focus:bg-white dark:focus:bg-[#14141A] focus:outline-none focus:ring-2 focus:ring-pink-500/25 focus:border-pink-400 transition";

const CreatePage = () => {
  const navigate = useNavigate();
  const { currentUser } = useSelector((state) => state.user);
  const user = currentUser?.data;
  const { uploadImage, uploadProgress, uploadError, uploading } =
    useImageUpload("posts");

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [imagePreview, setImagePreview] = useState(null);
  const [formData, setFormData] = useState({
    user_id: user?._id || "",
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

  const handleChange = (e) => {
    const { name, value } = e.target;
    setError("");
    setFormData((prev) => ({
      ...prev,
      [name]: value,
    }));
  };

  const handleFile = (file) => {
    if (!file) return;
    setError("");
    uploadImage(file, (downloadURL) => {
      setImagePreview(downloadURL);
      setFormData((prev) => ({
        ...prev,
        image: downloadURL,
      }));
    });
  };

  const handleImageChange = (e) => {
    handleFile(e.target.files?.[0]);
  };

  const handleDrop = (e) => {
    e.preventDefault();
    handleFile(e.dataTransfer.files?.[0]);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (loading || uploading) return;
    if (!formData.image) {
      setError("Please upload an image before submitting.");
      return;
    }

    setLoading(true);
    setError("");
    try {
      await axios.post("/posts", {
        ...formData,
        user_id: user?._id,
      });
      navigate("/account");
    } catch (err) {
      setError(getApiErrorMessage(err, "Failed to create post."));
    } finally {
      setLoading(false);
    }
  };

  return (
    <MainLayout>
      <div className="w-full space-y-6">
        <div className="space-y-1">
          <h1 className="text-2xl font-bold tracking-tight text-zinc-900 dark:text-zinc-100">
            Create Post
          </h1>
          <p className="text-sm text-zinc-500 dark:text-zinc-400">
            Submitted photos enter review before appearing in the public gallery.
          </p>
        </div>

        <form
          onSubmit={handleSubmit}
          className="grid grid-cols-1 md:grid-cols-2 gap-6 items-start"
        >
          {/* Drag & Drop Upload Zone */}
          <div
            onDragOver={(e) => e.preventDefault()}
            onDrop={handleDrop}
            className="space-y-3"
          >
            <input
              type="file"
              name="image"
              id="post-image-input"
              className="hidden"
              accept="image/*"
              onChange={handleImageChange}
            />
            <label
              htmlFor="post-image-input"
              className="block cursor-pointer rounded-3xl border-2 border-dashed border-pink-300 dark:border-zinc-700 bg-rose-50/40 dark:bg-[#14141A] p-8 text-center hover:border-pink-400 dark:hover:border-pink-500/60 transition"
            >
              {imagePreview ? (
                <div className="space-y-3">
                  <img
                    src={imagePreview}
                    alt="Post preview"
                    className="max-h-72 w-full object-contain mx-auto rounded-2xl"
                  />
                  <span className="inline-block text-xs font-medium text-pink-600 dark:text-pink-400">
                    Click or drop to replace image
                  </span>
                </div>
              ) : (
                <div className="py-8 space-y-3">
                  <div className="mx-auto h-12 w-12 rounded-2xl bg-pink-500/10 text-pink-600 dark:text-pink-400 flex items-center justify-center text-2xl">
                    <BiCloudUpload />
                  </div>
                  <div>
                    <p className="text-sm font-semibold text-zinc-900 dark:text-zinc-100">
                      Drop your image here
                    </p>
                    <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-1">
                      PNG, JPG, or WEBP up to 2MB
                    </p>
                  </div>
                  <span className="inline-block text-xs font-semibold px-4 py-1.5 rounded-full bg-pink-500/10 text-pink-600 dark:text-pink-400">
                    Browse Files
                  </span>
                </div>
              )}
            </label>

            {uploadError ? (
              <p className="text-rose-600 dark:text-rose-400 text-xs px-1">
                {uploadError}
              </p>
            ) : uploading ? (
              <div className="space-y-1 px-1">
                <div className="flex justify-between text-xs text-zinc-500">
                  <span>Uploading image...</span>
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
              <p className="text-emerald-600 dark:text-emerald-400 text-xs px-1">
                Image successfully uploaded!
              </p>
            ) : null}
          </div>

          {/* Post Details Card */}
          <div className="rounded-3xl border border-zinc-200/80 dark:border-zinc-800 bg-white dark:bg-[#14141A] p-6 space-y-4">
            <div>
              <label
                className="block text-xs font-medium text-zinc-600 dark:text-zinc-400 mb-1.5"
                htmlFor="title"
              >
                Title
              </label>
              <input
                type="text"
                name="title"
                id="title"
                placeholder="Give your photo a title"
                value={formData.title}
                onChange={handleChange}
                required
                className={fieldClass}
              />
            </div>

            <div>
              <label
                className="block text-xs font-medium text-zinc-600 dark:text-zinc-400 mb-1.5"
                htmlFor="description"
              >
                Description
              </label>
              <textarea
                name="description"
                id="description"
                rows={4}
                placeholder="Tell the story behind this shot..."
                value={formData.description}
                onChange={handleChange}
                required
                className={fieldClass}
              />
            </div>

            <PostMetadataFields
              idPrefix="create-post"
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
              <span className="block text-xs font-medium text-zinc-600 dark:text-zinc-400 mb-1.5">
                Visibility
              </span>
              <div className="grid grid-cols-2 gap-2">
                {["active", "inactive"].map((opt) => (
                  <button
                    key={opt}
                    type="button"
                    onClick={() =>
                      setFormData((prev) => ({ ...prev, status: opt }))
                    }
                    className={`py-2 rounded-xl text-xs font-semibold border transition ${
                      formData.status === opt
                        ? "border-pink-500 bg-pink-500/10 text-pink-600 dark:text-pink-400"
                        : "border-zinc-200/80 dark:border-zinc-800 bg-zinc-50 dark:bg-[#0B0B0F] text-zinc-500 dark:text-zinc-400"
                    }`}
                  >
                    {opt === "active" ? "Active" : "Draft / Inactive"}
                  </button>
                ))}
              </div>
            </div>

            {error && (
              <p className="text-xs text-rose-600 dark:text-rose-400">{error}</p>
            )}

            <button
              type="submit"
              disabled={loading || uploading}
              className="w-full py-2.5 rounded-xl bg-gradient-to-r from-rose-500 to-pink-600 text-white text-sm font-semibold shadow-sm hover:opacity-95 transition disabled:opacity-50"
            >
              {loading ? "Publishing..." : "Publish for Review"}
            </button>
          </div>
        </form>
      </div>
    </MainLayout>
  );
};

export default CreatePage;
