import { useCallback, useEffect, useMemo, useState } from "react";
import { FaTimes } from "react-icons/fa";
import {
  BiCategory,
  BiEdit,
  BiPlus,
  BiSearch,
  BiTrash,
  BiX,
} from "react-icons/bi";
import AdminLayout from "../../layouts/AdminLayout";
import { useCategoriesHook } from "../../hooks/useCategories";
import { useBodyScrollLock } from "../../hooks/useBodyScrollLock";
import axios, { getApiErrorMessage } from "../../api/axios";
import { filterCategories } from "../../utils/filters";

const fieldClass =
  "w-full rounded-xl px-3.5 py-2.5 text-sm bg-zinc-50 dark:bg-[#0B0B0F] border border-zinc-200/80 dark:border-zinc-800 text-zinc-900 dark:text-zinc-100 placeholder-zinc-400 focus:bg-white dark:focus:bg-[#121217] focus:outline-none focus:ring-2 focus:ring-pink-500/20 focus:border-pink-400 transition";

const EMPTY_FORM = {
  name: "",
  description: "",
  order: "",
  isActive: true,
};

const CategoriesPage = () => {
  const { categories, loading, error: loadError, refetch } = useCategoriesHook({
    includeInactive: true,
    withCounts: true,
  });

  const [searchText, setSearchText] = useState("");
  const [activeFilter, setActiveFilter] = useState("all");
  const [modalMode, setModalMode] = useState(null); // "create" | "edit" | "delete" | null
  const [selectedCategory, setSelectedCategory] = useState(null);
  const [formData, setFormData] = useState(EMPTY_FORM);
  const [submitting, setSubmitting] = useState(false);
  const [togglingId, setTogglingId] = useState(null);
  const [formError, setFormError] = useState("");
  const [bannerMessage, setBannerMessage] = useState("");

  useBodyScrollLock(Boolean(modalMode));

  const handleCloseModal = useCallback(() => {
    setModalMode(null);
    setSelectedCategory(null);
    setFormData(EMPTY_FORM);
    setFormError("");
  }, []);

  useEffect(() => {
    if (!modalMode) return undefined;
    const onKeyDown = (e) => {
      if (e.key === "Escape") handleCloseModal();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [modalMode, handleCloseModal]);

  const counts = useMemo(() => {
    let active = 0;
    let inactive = 0;
    for (const cat of categories) {
      if (cat?.isActive === false) inactive += 1;
      else active += 1;
    }
    return { total: categories.length, active, inactive };
  }, [categories]);

  const visibleCategories = useMemo(
    () => filterCategories(categories, { searchText, activeFilter }),
    [categories, searchText, activeFilter]
  );

  const openCreateModal = () => {
    setBannerMessage("");
    setFormError("");
    setSelectedCategory(null);
    setFormData(EMPTY_FORM);
    setModalMode("create");
  };

  const openEditModal = (category) => {
    setBannerMessage("");
    setFormError("");
    setSelectedCategory(category);
    setFormData({
      name: category.name || "",
      description: category.description || "",
      order: category.order ?? 0,
      isActive: category.isActive !== false,
    });
    setModalMode("edit");
  };

  const openDeleteModal = (category) => {
    setBannerMessage("");
    setFormError("");
    setSelectedCategory(category);
    setModalMode("delete");
  };

  const handleFieldChange = (e) => {
    const { name, value } = e.target;
    setFormError("");
    setFormData((prev) => ({ ...prev, [name]: value }));
  };

  const handleSubmitForm = async (e) => {
    e.preventDefault();
    if (submitting) return;

    setSubmitting(true);
    setFormError("");

    const payload = {
      description: formData.description.trim(),
      isActive: Boolean(formData.isActive),
    };

    if (formData.order !== "" && formData.order !== null && formData.order !== undefined) {
      payload.order = Number(formData.order);
    }

    if (!selectedCategory?.isDefault) {
      payload.name = formData.name.trim();
    }

    try {
      if (modalMode === "create") {
        await axios.post("/categories", payload);
        setBannerMessage(`Category "${payload.name}" created.`);
      } else if (modalMode === "edit" && selectedCategory?._id) {
        await axios.put(`/categories/${selectedCategory._id}`, payload);
        setBannerMessage(
          `Category "${payload.name || selectedCategory.name}" updated.`
        );
      }
      await refetch();
      handleCloseModal();
    } catch (err) {
      setFormError(getApiErrorMessage(err, "Failed to save category."));
    } finally {
      setSubmitting(false);
    }
  };

  const handleToggleActive = async (category) => {
    if (!category?._id || category.isDefault || togglingId) return;
    setTogglingId(category._id);
    setBannerMessage("");
    try {
      await axios.put(`/categories/${category._id}`, {
        isActive: category.isActive === false,
      });
      await refetch();
    } catch (err) {
      setBannerMessage(getApiErrorMessage(err, "Could not update category status."));
    } finally {
      setTogglingId(null);
    }
  };

  const handleConfirmDelete = async () => {
    if (!selectedCategory?._id || submitting) return;
    setSubmitting(true);
    setFormError("");
    try {
      const res = await axios.delete(`/categories/${selectedCategory._id}`);
      const moved = res.data?.data?.reassignedPosts || 0;
      setBannerMessage(
        moved > 0
          ? `Deleted "${selectedCategory.name}" and reassigned ${moved} ${
              moved === 1 ? "post" : "posts"
            } to "Other".`
          : `Deleted "${selectedCategory.name}".`
      );
      await refetch();
      handleCloseModal();
    } catch (err) {
      setFormError(getApiErrorMessage(err, "Failed to delete category."));
    } finally {
      setSubmitting(false);
    }
  };

  const summaryTabs = [
    { key: "all", label: "All Categories", count: counts.total, dot: "bg-pink-500" },
    { key: "active", label: "Active", count: counts.active, dot: "bg-emerald-500" },
    { key: "inactive", label: "Hidden", count: counts.inactive, dot: "bg-zinc-400" },
  ];

  return (
    <AdminLayout page="categories">
      <div className="space-y-6">
        {/* Page Header */}
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
          <div className="space-y-1">
            <h1 className="text-2xl font-bold tracking-tight text-zinc-900 dark:text-zinc-100">
              Categories
            </h1>
            <p className="text-sm text-zinc-500 dark:text-zinc-400">
              Manage dynamic gallery categories, display order, and visibility in real time.
            </p>
          </div>
          <button
            type="button"
            onClick={openCreateModal}
            className="inline-flex items-center justify-center gap-1.5 rounded-full bg-gradient-to-r from-rose-500 to-pink-600 text-white px-4 py-2 text-xs font-semibold shadow-sm hover:opacity-95 transition self-start sm:self-auto"
          >
            <BiPlus className="text-base" />
            <span>New Category</span>
          </button>
        </div>

        {/* Summary Stat Tabs */}
        <div className="grid grid-cols-3 gap-3">
          {summaryTabs.map((tab) => {
            const active = activeFilter === tab.key;
            return (
              <button
                key={tab.key}
                type="button"
                onClick={() => setActiveFilter(tab.key)}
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
                <p className="mt-1.5 text-2xl font-semibold tracking-tight text-zinc-900 dark:text-zinc-50 tabular-nums">
                  {tab.count}
                </p>
              </button>
            );
          })}
        </div>

        {/* Search & Feedback */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="relative flex-1 max-w-md">
            <BiSearch className="absolute left-3.5 top-1/2 -translate-y-1/2 text-zinc-400 text-base pointer-events-none" />
            <input
              type="text"
              aria-label="Search categories"
              placeholder="Search by name, slug, or description..."
              value={searchText}
              onChange={(e) => setSearchText(e.target.value)}
              className="w-full pl-10 pr-9 py-2.5 rounded-full text-sm bg-white dark:bg-[#121217] border border-zinc-200/80 dark:border-zinc-800/90 text-zinc-900 dark:text-zinc-100 placeholder-zinc-400 focus:outline-none focus:ring-2 focus:ring-pink-500/20 focus:border-pink-400 transition"
            />
            {searchText && (
              <button
                type="button"
                aria-label="Clear search"
                onClick={() => setSearchText("")}
                className="absolute right-3 top-1/2 -translate-y-1/2 h-5 w-5 rounded-full flex items-center justify-center text-zinc-400 hover:text-zinc-700 dark:hover:text-zinc-200"
              >
                <BiX className="text-base" />
              </button>
            )}
          </div>

          {bannerMessage && (
            <p className="text-xs font-medium text-pink-600 dark:text-pink-400">
              {bannerMessage}
            </p>
          )}
        </div>

        {/* Categories Table Card */}
        <div className="rounded-3xl border border-zinc-200/80 dark:border-zinc-800 bg-white dark:bg-[#121217] overflow-hidden">
          <div className="overflow-x-auto">
            <table className="min-w-full text-left text-sm">
              <thead className="border-b border-zinc-200/80 dark:border-zinc-800 text-xs text-zinc-500 dark:text-zinc-400">
                <tr>
                  <th className="py-3.5 px-4 font-medium w-20">Order</th>
                  <th className="py-3.5 px-4 font-medium">Category</th>
                  <th className="py-3.5 px-4 font-medium">Description</th>
                  <th className="py-3.5 px-4 font-medium">Posts</th>
                  <th className="py-3.5 px-4 font-medium">Visibility</th>
                  <th className="py-3.5 px-4 font-medium text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-100 dark:divide-zinc-800/70">
                {loading ? (
                  <tr>
                    <td colSpan={6} className="py-10 text-center text-sm text-zinc-500">
                      Loading categories...
                    </td>
                  </tr>
                ) : loadError ? (
                  <tr>
                    <td colSpan={6} className="py-10 text-center text-sm text-rose-500">
                      {loadError}
                    </td>
                  </tr>
                ) : visibleCategories.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="py-12 text-center">
                      <div className="space-y-2">
                        <BiCategory className="mx-auto text-2xl text-zinc-400" />
                        <p className="text-sm text-zinc-500">No categories found.</p>
                      </div>
                    </td>
                  </tr>
                ) : (
                  visibleCategories.map((cat) => (
                    <tr
                      key={cat._id}
                      className="hover:bg-zinc-50/80 dark:hover:bg-zinc-800/25 transition"
                    >
                      <td className="py-3.5 px-4">
                        <span className="inline-flex items-center justify-center min-w-[2rem] px-2 py-0.5 rounded-lg bg-zinc-100 dark:bg-zinc-800 text-xs font-semibold text-zinc-600 dark:text-zinc-300 tabular-nums">
                          {cat.order ?? 0}
                        </span>
                      </td>
                      <td className="py-3.5 px-4">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-semibold text-zinc-900 dark:text-zinc-100">
                            {cat.name}
                          </span>
                          {cat.isDefault && (
                            <span className="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-pink-500/10 text-pink-600 dark:text-pink-400">
                              Default
                            </span>
                          )}
                        </div>
                        <p className="text-[11px] text-zinc-400 dark:text-zinc-500">
                          /{cat.slug}
                        </p>
                      </td>
                      <td className="py-3.5 px-4 text-xs text-zinc-500 dark:text-zinc-400 max-w-xs truncate">
                        {cat.description || "—"}
                      </td>
                      <td className="py-3.5 px-4 text-xs font-medium text-zinc-700 dark:text-zinc-300 tabular-nums whitespace-nowrap">
                        {cat.postCount ?? 0} {(cat.postCount ?? 0) === 1 ? "post" : "posts"}
                      </td>
                      <td className="py-3.5 px-4">
                        <button
                          type="button"
                          disabled={cat.isDefault || togglingId === cat._id}
                          onClick={() => handleToggleActive(cat)}
                          title={
                            cat.isDefault
                              ? "Default category stays active"
                              : "Click to toggle visibility"
                          }
                          className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-semibold transition disabled:cursor-not-allowed ${
                            cat.isActive !== false
                              ? "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 hover:bg-emerald-500/25"
                              : "bg-zinc-200/80 dark:bg-zinc-800 text-zinc-600 dark:text-zinc-400 hover:bg-zinc-300/80 dark:hover:bg-zinc-700"
                          }`}
                        >
                          <span
                            className={`h-1.5 w-1.5 rounded-full ${
                              cat.isActive !== false ? "bg-emerald-500" : "bg-zinc-400"
                            }`}
                          />
                          <span>{cat.isActive !== false ? "Active" : "Hidden"}</span>
                        </button>
                      </td>
                      <td className="py-3.5 px-4 text-right whitespace-nowrap space-x-1.5">
                        <button
                          type="button"
                          aria-label={`Edit ${cat.name}`}
                          onClick={() => openEditModal(cat)}
                          className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-zinc-200 dark:border-zinc-800 text-zinc-600 dark:text-zinc-300 hover:bg-zinc-100 dark:hover:bg-zinc-800 transition"
                        >
                          <BiEdit className="text-base" />
                        </button>
                        <button
                          type="button"
                          aria-label={`Delete ${cat.name}`}
                          disabled={cat.isDefault}
                          title={
                            cat.isDefault
                              ? "Default fallback category cannot be deleted"
                              : `Delete ${cat.name}`
                          }
                          onClick={() => openDeleteModal(cat)}
                          className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-rose-200 dark:border-rose-900/60 text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/50 transition disabled:opacity-35 disabled:cursor-not-allowed"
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

      {/* Create / Edit Modal */}
      {(modalMode === "create" || modalMode === "edit") && (
        <div
          className="fixed inset-0 bg-black/75 backdrop-blur-sm flex items-center justify-center z-50 p-4"
          onClick={handleCloseModal}
        >
          <div
            className="bg-white dark:bg-[#121217] border border-zinc-200/80 dark:border-zinc-800 p-6 relative w-full max-w-md rounded-3xl shadow-2xl space-y-5"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-semibold text-zinc-900 dark:text-zinc-100">
                {modalMode === "create" ? "New Category" : "Edit Category"}
              </h2>
              <button
                type="button"
                aria-label="Close modal"
                onClick={handleCloseModal}
                className="h-8 w-8 rounded-full border border-zinc-200 dark:border-zinc-800 flex items-center justify-center text-zinc-400 hover:text-zinc-900 dark:hover:text-zinc-100"
              >
                <FaTimes className="text-xs" />
              </button>
            </div>

            <form onSubmit={handleSubmitForm} className="space-y-4">
              <div>
                <label
                  htmlFor="category-name"
                  className="block text-xs font-medium text-zinc-600 dark:text-zinc-400 mb-1.5"
                >
                  Category Name
                </label>
                <input
                  id="category-name"
                  type="text"
                  name="name"
                  maxLength={50}
                  required
                  disabled={Boolean(selectedCategory?.isDefault)}
                  placeholder="e.g. Street Photography"
                  value={formData.name}
                  onChange={handleFieldChange}
                  className={`${fieldClass} disabled:opacity-60`}
                />
                {selectedCategory?.isDefault ? (
                  <p className="mt-1 text-[11px] text-zinc-400">
                    The default fallback category name cannot be changed.
                  </p>
                ) : modalMode === "edit" ? (
                  <p className="mt-1 text-[11px] text-zinc-400">
                    Renaming updates all existing posts in this category automatically.
                  </p>
                ) : null}
              </div>

              <div>
                <label
                  htmlFor="category-description"
                  className="block text-xs font-medium text-zinc-600 dark:text-zinc-400 mb-1.5"
                >
                  Description (Optional)
                </label>
                <textarea
                  id="category-description"
                  name="description"
                  rows={2}
                  maxLength={200}
                  placeholder="Short note describing what belongs here..."
                  value={formData.description}
                  onChange={handleFieldChange}
                  className={fieldClass}
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label
                    htmlFor="category-order"
                    className="block text-xs font-medium text-zinc-600 dark:text-zinc-400 mb-1.5"
                  >
                    Display Order
                  </label>
                  <input
                    id="category-order"
                    type="number"
                    name="order"
                    min={0}
                    max={9999}
                    placeholder="Auto"
                    value={formData.order}
                    onChange={handleFieldChange}
                    className={fieldClass}
                  />
                </div>

                <div>
                  <span className="block text-xs font-medium text-zinc-600 dark:text-zinc-400 mb-1.5">
                    Visibility
                  </span>
                  <div className="grid grid-cols-2 gap-1.5">
                    {[
                      { value: true, label: "Active" },
                      { value: false, label: "Hidden" },
                    ].map((opt) => (
                      <button
                        key={opt.label}
                        type="button"
                        disabled={Boolean(selectedCategory?.isDefault) && !opt.value}
                        onClick={() =>
                          setFormData((prev) => ({ ...prev, isActive: opt.value }))
                        }
                        className={`py-2.5 rounded-xl text-xs font-semibold border transition disabled:opacity-40 ${
                          formData.isActive === opt.value
                            ? "border-pink-500 bg-pink-500/10 text-pink-600 dark:text-pink-400"
                            : "border-zinc-200/80 dark:border-zinc-800 bg-zinc-50 dark:bg-[#0B0B0F] text-zinc-500"
                        }`}
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              {formError && (
                <p className="text-xs text-rose-600 dark:text-rose-400">{formError}</p>
              )}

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
                  disabled={submitting}
                  className="px-4 py-2 rounded-xl bg-gradient-to-r from-rose-500 to-pink-600 text-white text-xs font-semibold shadow-sm hover:opacity-95 disabled:opacity-50 transition"
                >
                  {submitting
                    ? "Saving..."
                    : modalMode === "create"
                      ? "Create Category"
                      : "Save Changes"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Delete Modal */}
      {modalMode === "delete" && selectedCategory && (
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
                Delete Category
              </h2>
              <button
                type="button"
                aria-label="Close modal"
                onClick={handleCloseModal}
                className="h-8 w-8 rounded-full border border-zinc-200 dark:border-zinc-800 flex items-center justify-center text-zinc-400"
              >
                <FaTimes className="text-xs" />
              </button>
            </div>
            <p className="text-sm text-zinc-600 dark:text-zinc-400 leading-relaxed">
              Delete <strong className="text-zinc-900 dark:text-zinc-100">{selectedCategory.name}</strong>?
              Any existing posts using this category will safely be reassigned to{" "}
              <strong className="text-zinc-900 dark:text-zinc-100">Other</strong>.
            </p>
            {formError && (
              <p className="text-xs text-rose-600 dark:text-rose-400">{formError}</p>
            )}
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
                onClick={handleConfirmDelete}
                className="px-4 py-2 rounded-xl bg-rose-600 text-white text-xs font-semibold hover:bg-rose-700 disabled:opacity-50"
              >
                {submitting ? "Deleting..." : "Delete"}
              </button>
            </div>
          </div>
        </div>
      )}
    </AdminLayout>
  );
};

export default CategoriesPage;
