/**
 * Pure, null-safe filtering and real-time state helpers for posts, saves, users, and contacts.
 */

export const formatLocalDateKey = (value) => {
  if (!value) return "";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
};

export const upsertById = (items, incoming) => {
  const list = Array.isArray(items) ? items : [];
  if (!incoming || !incoming._id) return list;

  const exists = list.some((item) => item?._id === incoming._id);
  if (exists) {
    return list.map((item) => (item?._id === incoming._id ? incoming : item));
  }
  return [incoming, ...list];
};

export const updateById = (items, updated) => {
  const list = Array.isArray(items) ? items : [];
  if (!updated || !updated._id) return list;
  return list.map((item) => (item?._id === updated._id ? updated : item));
};

export const removeById = (items, id) => {
  const list = Array.isArray(items) ? items : [];
  if (!id) return list;
  const targetId = typeof id === "object" && id !== null && "_id" in id ? id._id : id;
  return list.filter((item) => item?._id !== targetId);
};

export const isPublicPost = (post) =>
  Boolean(post && post.approve === "approved" && post.status === "active");

/**
 * Applies a real-time postUpdated event cleanly:
 * - In public views (onlyPublic=true), upserts newly approved+active posts and removes
 *   posts that transitioned to pending/unapproved/inactive.
 * - In owner/admin views, upserts or updates in place.
 */
export const applyPostUpdate = (items, updatedPost, { onlyPublic = false } = {}) => {
  const list = Array.isArray(items) ? items : [];
  if (!updatedPost || !updatedPost._id) return list;

  if (onlyPublic) {
    return isPublicPost(updatedPost)
      ? upsertById(list, updatedPost)
      : removeById(list, updatedPost._id);
  }

  return upsertById(list, updatedPost);
};

/**
 * Synchronizes saved post snapshots when the underlying post is edited or moderated.
 */
export const applyPostUpdateToSaves = (saves, updatedPost) => {
  const list = Array.isArray(saves) ? saves : [];
  if (!updatedPost || !updatedPost._id) return list;

  return list.map((save) => {
    const savedPostId =
      typeof save?.post_id === "object" ? save.post_id?._id : save?.post_id;
    if (savedPostId !== updatedPost._id) return save;
    return {
      ...save,
      post_id: {
        ...(typeof save.post_id === "object" && save.post_id ? save.post_id : {}),
        ...updatedPost,
      },
    };
  });
};

/**
 * Removes saves pointing to a deleted post in real time.
 */
export const removeSavesByPostId = (saves, deletedPostId) => {
  const list = Array.isArray(saves) ? saves : [];
  if (!deletedPostId) return list;
  const target = String(deletedPostId);

  return list.filter((save) => {
    const savedPostId =
      typeof save?.post_id === "object" ? save.post_id?._id : save?.post_id;
    return String(savedPostId || "") !== target;
  });
};

export const filterPosts = (
  posts,
  {
    searchText = "",
    selectedDate = "",
    statusFilter = "",
    approveFilter = "",
    categoryFilter = "",
    tagFilter = "",
  } = {}
) => {
  const list = Array.isArray(posts) ? posts : [];
  const query = searchText.trim().toLowerCase();
  const normalizedCategory =
    categoryFilter && categoryFilter !== "All" ? categoryFilter : "";
  const normalizedTag = tagFilter.trim().replace(/^#+/, "").toLowerCase();

  return list.filter((post) => {
    if (!post) return false;

    if (query) {
      const idMatch = String(post._id || "").toLowerCase().includes(query);
      const titleMatch = String(post.title || "").toLowerCase().includes(query);
      const descMatch = String(post.description || "").toLowerCase().includes(query);
      const categoryMatch = String(post.category || "Other")
        .toLowerCase()
        .includes(query);
      const creditMatch = String(post.credit || "").toLowerCase().includes(query);
      const tagsMatch =
        Array.isArray(post.tags) &&
        post.tags.some((t) => String(t || "").toLowerCase().includes(query));
      const emailMatch = String(post.user_id?.email || "").toLowerCase().includes(query);
      const nameMatch = String(post.user_id?.name || "").toLowerCase().includes(query);
      if (
        !idMatch &&
        !titleMatch &&
        !descMatch &&
        !categoryMatch &&
        !creditMatch &&
        !tagsMatch &&
        !emailMatch &&
        !nameMatch
      ) {
        return false;
      }
    }

    if (normalizedCategory && (post.category || "Other") !== normalizedCategory) {
      return false;
    }

    if (normalizedTag) {
      const postTags = Array.isArray(post.tags) ? post.tags : [];
      if (!postTags.some((t) => String(t || "").toLowerCase() === normalizedTag)) {
        return false;
      }
    }

    if (statusFilter && post.status !== statusFilter) {
      return false;
    }

    if (approveFilter && post.approve !== approveFilter) {
      return false;
    }

    if (selectedDate && formatLocalDateKey(post.createdAt) !== selectedDate) {
      return false;
    }

    return true;
  });
};

export const filterSaves = (
  saves,
  { searchText = "", selectedDate = "", onlyApprovedActive = true } = {}
) => {
  const list = Array.isArray(saves) ? saves : [];
  const query = searchText.trim().toLowerCase();

  return list.filter((save) => {
    const post = save?.post_id;
    if (!post) return false;

    if (onlyApprovedActive && (post.approve !== "approved" || post.status !== "active")) {
      return false;
    }

    if (query) {
      const titleMatch = String(post.title || "").toLowerCase().includes(query);
      const descMatch = String(post.description || "").toLowerCase().includes(query);
      const categoryMatch = String(post.category || "Other")
        .toLowerCase()
        .includes(query);
      const creditMatch = String(post.credit || "").toLowerCase().includes(query);
      const tagsMatch =
        Array.isArray(post.tags) &&
        post.tags.some((t) => String(t || "").toLowerCase().includes(query));
      const authorEmail = String(post.user_id?.email || save.user_id?.email || "")
        .toLowerCase()
        .includes(query);
      const authorName = String(post.user_id?.name || "").toLowerCase().includes(query);
      if (
        !titleMatch &&
        !descMatch &&
        !categoryMatch &&
        !creditMatch &&
        !tagsMatch &&
        !authorEmail &&
        !authorName
      ) {
        return false;
      }
    }

    if (selectedDate && formatLocalDateKey(save.createdAt) !== selectedDate) {
      return false;
    }

    return true;
  });
};

export const filterAndSortUsers = (users, { searchText = "" } = {}) => {
  const list = Array.isArray(users) ? [...users] : [];
  const query = searchText.trim().toLowerCase();

  const sorted = list.sort((a, b) =>
    String(a?.role || "").localeCompare(String(b?.role || ""))
  );

  if (!query) return sorted;

  return sorted.filter((user) => {
    const idMatch = String(user?._id || "").toLowerCase().includes(query);
    const nameMatch = String(user?.name || "").toLowerCase().includes(query);
    const emailMatch = String(user?.email || "").toLowerCase().includes(query);
    return idMatch || nameMatch || emailMatch;
  });
};

export const filterContacts = (contacts, { searchText = "", selectedDate = "" } = {}) => {
  const list = Array.isArray(contacts) ? contacts : [];
  const query = searchText.trim().toLowerCase();

  return list.filter((contact) => {
    if (!contact) return false;

    if (query) {
      const nameMatch = String(contact.name || "").toLowerCase().includes(query);
      const emailMatch = String(contact.email || "").toLowerCase().includes(query);
      const subjectMatch = String(contact.subject || "").toLowerCase().includes(query);
      const messageMatch = String(contact.message || "").toLowerCase().includes(query);
      if (!nameMatch && !emailMatch && !subjectMatch && !messageMatch) {
        return false;
      }
    }

    if (selectedDate && formatLocalDateKey(contact.createdAt) !== selectedDate) {
      return false;
    }

    return true;
  });
};

export const sortCategories = (categories) => {
  const list = Array.isArray(categories) ? [...categories] : [];
  return list.sort(
    (a, b) =>
      (Number(a?.order) || 0) - (Number(b?.order) || 0) ||
      String(a?.name || "").localeCompare(String(b?.name || ""))
  );
};

export const applyCategoryUpsert = (
  categories,
  incoming,
  { includeInactive = false } = {}
) => {
  const list = Array.isArray(categories) ? categories : [];
  if (!incoming || !incoming._id) return list;

  if (!includeInactive && incoming.isActive === false) {
    return sortCategories(removeById(list, incoming._id));
  }

  return sortCategories(upsertById(list, incoming));
};

export const filterCategories = (
  categories,
  { searchText = "", activeFilter = "all" } = {}
) => {
  const list = sortCategories(categories);
  const query = searchText.trim().toLowerCase();

  return list.filter((cat) => {
    if (!cat) return false;
    if (activeFilter === "active" && cat.isActive === false) return false;
    if (activeFilter === "inactive" && cat.isActive !== false) return false;

    if (query) {
      const nameMatch = String(cat.name || "").toLowerCase().includes(query);
      const slugMatch = String(cat.slug || "").toLowerCase().includes(query);
      const descMatch = String(cat.description || "").toLowerCase().includes(query);
      if (!nameMatch && !slugMatch && !descMatch) return false;
    }

    return true;
  });
};
