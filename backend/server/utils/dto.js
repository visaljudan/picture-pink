const toPlain = (doc) => {
  if (!doc) return null;
  if (typeof doc.toObject === "function") {
    return doc.toObject({ virtuals: false });
  }
  return { ...doc };
};

const isPopulatedDoc = (value) =>
  value !== null &&
  typeof value === "object" &&
  ("_id" in value || "email" in value || "title" in value);

/**
 * Strips sensitive fields (password, token, __v) from a User document.
 * Safe for public endpoints, populated relations, and WebSocket broadcasts.
 */
export const toPublicUser = (user) => {
  if (!user) return null;
  if (!isPopulatedDoc(user)) return user;

  const plain = toPlain(user);
  return {
    _id: plain._id,
    name: plain.name,
    email: plain.email,
    role: plain.role,
    profile_image: plain.profile_image,
    createdAt: plain.createdAt,
    updatedAt: plain.updatedAt,
  };
};

/**
 * Outbound user payload for authentication (signup/signin) and self-profile updates.
 * Includes the caller's own JWT token while never exposing password hashes.
 */
export const toAuthUser = (user, tokenOverride = undefined) => {
  if (!user) return null;
  const plain = toPlain(user);
  const publicUser = toPublicUser(plain);
  const token = tokenOverride !== undefined ? tokenOverride : user.token ?? plain.token;

  return {
    ...publicUser,
    ...(token ? { token } : {}),
  };
};

/**
 * Outbound Post DTO that guarantees any populated user_id is sanitized.
 */
export const toPostResponse = (post) => {
  if (!post) return null;
  const plain = toPlain(post);

  return {
    _id: plain._id,
    user_id: isPopulatedDoc(plain.user_id) ? toPublicUser(plain.user_id) : plain.user_id,
    title: plain.title,
    description: plain.description,
    status: plain.status,
    approve: plain.approve,
    image: plain.image,
    createdAt: plain.createdAt,
    updatedAt: plain.updatedAt,
  };
};

/**
 * Outbound Save DTO that sanitizes populated user_id and post_id.
 */
export const toSaveResponse = (save) => {
  if (!save) return null;
  const plain = toPlain(save);

  return {
    _id: plain._id,
    user_id: isPopulatedDoc(plain.user_id) ? toPublicUser(plain.user_id) : plain.user_id,
    post_id: isPopulatedDoc(plain.post_id) ? toPostResponse(plain.post_id) : plain.post_id,
    createdAt: plain.createdAt,
    updatedAt: plain.updatedAt,
  };
};

/**
 * Outbound Contact DTO excluding internal Mongoose fields.
 */
export const toContactResponse = (contact) => {
  if (!contact) return null;
  const plain = toPlain(contact);

  return {
    _id: plain._id,
    name: plain.name,
    email: plain.email,
    subject: plain.subject,
    message: plain.message,
    createdAt: plain.createdAt,
    updatedAt: plain.updatedAt,
  };
};
