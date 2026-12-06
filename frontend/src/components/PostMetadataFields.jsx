import { useState } from "react";
import PropTypes from "prop-types";
import {
  BiChevronDown,
  BiChevronUp,
  BiLinkExternal,
  BiPlus,
  BiTag,
  BiX,
} from "react-icons/bi";
import {
  MAX_CREDIT_LENGTH,
  MAX_POST_TAGS,
  addTagToList,
  removeTagFromList,
} from "../utils/postTaxonomy";
import { useCategoriesHook } from "../hooks/useCategories";

const fieldClass =
  "w-full rounded-xl px-3.5 py-2.5 text-sm bg-zinc-50 dark:bg-[#0B0B0F] border border-zinc-200/80 dark:border-zinc-800 text-zinc-900 dark:text-zinc-100 placeholder-zinc-400 focus:bg-white dark:focus:bg-[#14141A] focus:outline-none focus:ring-2 focus:ring-pink-500/25 focus:border-pink-400 transition";

const PostMetadataFields = ({
  category = "Other",
  tags = [],
  credit = "",
  sourceUrl = "",
  portfolioUrl = "",
  onFieldChange,
  onTagsChange,
  idPrefix = "post",
}) => {
  const [tagDraft, setTagDraft] = useState("");
  const [tagError, setTagError] = useState("");
  const [showAttribution, setShowAttribution] = useState(
    Boolean(credit || sourceUrl || portfolioUrl)
  );
  const { categoryNames } = useCategoriesHook();

  const categoryOptions =
    category && !categoryNames.includes(category)
      ? [category, ...categoryNames]
      : categoryNames;

  const safeTags = Array.isArray(tags) ? tags : [];
  const hasAttributionValues = Boolean(
    credit?.trim() || sourceUrl?.trim() || portfolioUrl?.trim()
  );

  const commitDraftTag = (rawValue) => {
    const { tags: nextTags, error } = addTagToList(safeTags, rawValue);
    setTagError(error);
    if (nextTags !== safeTags) {
      onTagsChange(nextTags);
    }
    if (!error) {
      setTagDraft("");
    }
  };

  const handleTagKeyDown = (e) => {
    if (e.key === "Enter" || e.key === ",") {
      e.preventDefault();
      if (tagDraft.trim()) {
        commitDraftTag(tagDraft);
      }
    } else if (e.key === "Backspace" && !tagDraft && safeTags.length > 0) {
      e.preventDefault();
      setTagError("");
      onTagsChange(safeTags.slice(0, -1));
    }
  };

  const handleTagInputChange = (e) => {
    const val = e.target.value;
    setTagError("");
    if (val.includes(",")) {
      commitDraftTag(val);
    } else {
      setTagDraft(val);
    }
  };

  const handleRemoveTag = (tag) => {
    setTagError("");
    onTagsChange(removeTagFromList(safeTags, tag));
  };

  return (
    <div className="space-y-4">
      {/* Category Selector */}
      <div>
        <label
          htmlFor={`${idPrefix}-category`}
          className="block text-xs font-medium text-zinc-600 dark:text-zinc-400 mb-1.5"
        >
          Category
        </label>
        <select
          id={`${idPrefix}-category`}
          name="category"
          value={category || "Other"}
          onChange={onFieldChange}
          className={fieldClass}
        >
          {categoryOptions.map((cat) => (
            <option key={cat} value={cat}>
              {cat}
            </option>
          ))}
        </select>
      </div>

      {/* Tags Chip Input */}
      <div>
        <div className="flex items-center justify-between mb-1.5">
          <label
            htmlFor={`${idPrefix}-tags-input`}
            className="inline-flex items-center gap-1.5 text-xs font-medium text-zinc-600 dark:text-zinc-400"
          >
            <BiTag className="text-pink-500" />
            <span>Tags</span>
          </label>
          <span className="text-[11px] text-zinc-400 dark:text-zinc-500">
            {safeTags.length}/{MAX_POST_TAGS}
          </span>
        </div>

        <div className="rounded-xl p-2 bg-zinc-50 dark:bg-[#0B0B0F] border border-zinc-200/80 dark:border-zinc-800 focus-within:bg-white dark:focus-within:bg-[#14141A] focus-within:ring-2 focus-within:ring-pink-500/25 focus-within:border-pink-400 transition">
          {safeTags.length > 0 && (
            <div className="flex flex-wrap gap-1.5 mb-2">
              {safeTags.map((tag) => (
                <span
                  key={tag}
                  className="inline-flex items-center gap-1 pl-2.5 pr-1.5 py-0.5 rounded-full text-xs font-medium bg-pink-500/10 text-pink-700 dark:text-pink-300 border border-pink-500/20"
                >
                  <span>#{tag}</span>
                  <button
                    type="button"
                    onClick={() => handleRemoveTag(tag)}
                    aria-label={`Remove tag ${tag}`}
                    className="h-4 w-4 rounded-full flex items-center justify-center hover:bg-pink-500/20 transition"
                  >
                    <BiX className="text-sm" />
                  </button>
                </span>
              ))}
            </div>
          )}

          <div className="flex items-center gap-1.5">
            <input
              id={`${idPrefix}-tags-input`}
              type="text"
              value={tagDraft}
              onChange={handleTagInputChange}
              onKeyDown={handleTagKeyDown}
              onBlur={() => {
                if (tagDraft.trim()) commitDraftTag(tagDraft);
              }}
              disabled={safeTags.length >= MAX_POST_TAGS}
              placeholder={
                safeTags.length >= MAX_POST_TAGS
                  ? `Maximum ${MAX_POST_TAGS} tags reached`
                  : "Type a tag and press Enter or comma (e.g. pastel, minimal)"
              }
              className="flex-1 min-w-0 bg-transparent px-1.5 py-1 text-sm text-zinc-900 dark:text-zinc-100 placeholder-zinc-400 focus:outline-none disabled:opacity-50"
            />
            {tagDraft.trim() && safeTags.length < MAX_POST_TAGS && (
              <button
                type="button"
                onClick={() => commitDraftTag(tagDraft)}
                className="inline-flex items-center gap-0.5 px-2.5 py-1 rounded-lg text-xs font-semibold bg-pink-500/10 text-pink-600 dark:text-pink-400 hover:bg-pink-500/20 transition"
              >
                <BiPlus />
                Add
              </button>
            )}
          </div>
        </div>

        {tagError ? (
          <p className="mt-1 text-[11px] text-rose-600 dark:text-rose-400">
            {tagError}
          </p>
        ) : (
          <p className="mt-1 text-[11px] text-zinc-400 dark:text-zinc-500">
            Lowercase letters, numbers, and hyphens only. Press Enter or comma to add.
          </p>
        )}
      </div>

      {/* Expandable Attribution & Links Section */}
      <div className="rounded-2xl border border-zinc-200/80 dark:border-zinc-800 bg-zinc-50/60 dark:bg-[#0B0B0F]/60 overflow-hidden">
        <button
          type="button"
          onClick={() => setShowAttribution((prev) => !prev)}
          aria-expanded={showAttribution}
          className="w-full flex items-center justify-between px-4 py-3 text-left hover:bg-zinc-100/70 dark:hover:bg-zinc-800/40 transition"
        >
          <div className="flex items-center gap-2">
            <BiLinkExternal className="text-pink-500 text-base shrink-0" />
            <span className="text-xs font-semibold text-zinc-700 dark:text-zinc-200">
              Attribution &amp; Links (Optional)
            </span>
            {hasAttributionValues && !showAttribution && (
              <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-pink-500/10 text-pink-600 dark:text-pink-400">
                Added
              </span>
            )}
          </div>
          {showAttribution ? (
            <BiChevronUp className="text-zinc-400 text-lg shrink-0" />
          ) : (
            <BiChevronDown className="text-zinc-400 text-lg shrink-0" />
          )}
        </button>

        {showAttribution && (
          <div className="px-4 pb-4 pt-1 space-y-3 border-t border-zinc-200/70 dark:border-zinc-800">
            <div>
              <div className="flex items-center justify-between mb-1">
                <label
                  htmlFor={`${idPrefix}-credit`}
                  className="text-xs font-medium text-zinc-600 dark:text-zinc-400"
                >
                  Credit / Artist
                </label>
                <span className="text-[11px] text-zinc-400 dark:text-zinc-500">
                  {(credit || "").length}/{MAX_CREDIT_LENGTH}
                </span>
              </div>
              <input
                id={`${idPrefix}-credit`}
                type="text"
                name="credit"
                maxLength={MAX_CREDIT_LENGTH}
                placeholder="e.g. Mina Park · Fujifilm X-T5"
                value={credit}
                onChange={onFieldChange}
                className={fieldClass}
              />
            </div>

            <div>
              <label
                htmlFor={`${idPrefix}-source-url`}
                className="block text-xs font-medium text-zinc-600 dark:text-zinc-400 mb-1"
              >
                Source Image URL
              </label>
              <input
                id={`${idPrefix}-source-url`}
                type="url"
                name="source_url"
                placeholder="https://unsplash.com/photos/..."
                value={sourceUrl}
                onChange={onFieldChange}
                className={fieldClass}
              />
            </div>

            <div>
              <label
                htmlFor={`${idPrefix}-portfolio-url`}
                className="block text-xs font-medium text-zinc-600 dark:text-zinc-400 mb-1"
              >
                Creator Portfolio URL
              </label>
              <input
                id={`${idPrefix}-portfolio-url`}
                type="url"
                name="portfolio_url"
                placeholder="https://your-portfolio.com"
                value={portfolioUrl}
                onChange={onFieldChange}
                className={fieldClass}
              />
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

PostMetadataFields.propTypes = {
  category: PropTypes.string,
  tags: PropTypes.arrayOf(PropTypes.string),
  credit: PropTypes.string,
  sourceUrl: PropTypes.string,
  portfolioUrl: PropTypes.string,
  onFieldChange: PropTypes.func.isRequired,
  onTagsChange: PropTypes.func.isRequired,
  idPrefix: PropTypes.string,
};

export default PostMetadataFields;
