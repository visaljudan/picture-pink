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

export const filterPosts = (
  posts,
  { searchText = "", selectedDate = "", statusFilter = "", approveFilter = "" } = {}
) => {
  const list = Array.isArray(posts) ? posts : [];
  const query = searchText.trim().toLowerCase();

  return list.filter((post) => {
    if (!post) return false;

    if (query) {
      const idMatch = String(post._id || "").toLowerCase().includes(query);
      const titleMatch = String(post.title || "").toLowerCase().includes(query);
      const descMatch = String(post.description || "").toLowerCase().includes(query);
      const emailMatch = String(post.user_id?.email || "").toLowerCase().includes(query);
      const nameMatch = String(post.user_id?.name || "").toLowerCase().includes(query);
      if (!idMatch && !titleMatch && !descMatch && !emailMatch && !nameMatch) {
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
      const authorEmail = String(post.user_id?.email || save.user_id?.email || "")
        .toLowerCase()
        .includes(query);
      const authorName = String(post.user_id?.name || "").toLowerCase().includes(query);
      if (!titleMatch && !descMatch && !authorEmail && !authorName) {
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
