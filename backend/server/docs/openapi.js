/**
 * Builds the OpenAPI 3.0.3 specification for the Picture Pink REST API.
 * Accepts an optional baseUrl so deployed domains (e.g. https://domain-backend.com)
 * work seamlessly inside Swagger UI's "Try it out" runner.
 */
export const buildOpenApiSpec = (baseUrl = "") => {
  const normalizedBase = baseUrl ? baseUrl.replace(/\/+$/, "") : "";
  const servers = normalizedBase
    ? [{ url: normalizedBase, description: "Current Server" }]
    : [
        {
          url:
            process.env.PUBLIC_API_URL ||
            `http://localhost:${process.env.PORT || 5000}`,
          description: "API Server",
        },
      ];

  const errorRef = { $ref: "#/components/schemas/ErrorResponse" };
  const bearerSecurity = [{ bearerAuth: [] }];

  const objectIdParam = (name, description) => ({
    name,
    in: "path",
    required: true,
    description,
    schema: {
      type: "string",
      pattern: "^[0-9a-fA-F]{24}$",
      example: "665f1a2b3c4d5e6f7a8b9c0d",
    },
  });

  return {
    openapi: "3.0.3",
    info: {
      title: "Picture Pink API",
      version: "1.0.0",
      description:
        "REST + Socket.IO backend API for Picture Pink. Executing `POST /api/auth/signin` or `POST /api/auth/signup` inside Swagger UI automatically stores the returned Bearer JWT for subsequent authorized requests.",
    },
    servers,
    tags: [
      { name: "Health", description: "Service liveness, readiness, and status probes" },
      { name: "Auth", description: "User registration, sign-in, and JWT session revocation" },
      { name: "Users", description: "User profiles and administration" },
      { name: "Posts", description: "Photo posts, moderation workflow, and user feeds" },
      { name: "Categories", description: "Dynamic photo categories managed by administrators" },
      { name: "Saves", description: "User favourite/saved posts toggle and listing" },
      { name: "Contacts", description: "Contact form submissions and admin inbox" },
    ],
    components: {
      securitySchemes: {
        bearerAuth: {
          type: "http",
          scheme: "bearer",
          bearerFormat: "JWT",
          description: "Enter JWT token returned by /api/auth/signin or /api/auth/signup",
        },
      },
      schemas: {
        PublicUser: {
          type: "object",
          properties: {
            _id: { type: "string", example: "665f1a2b3c4d5e6f7a8b9c0d" },
            name: { type: "string", example: "Mina Park" },
            email: { type: "string", format: "email", example: "mina@picturepink.com" },
            role: { type: "string", enum: ["User", "Admin"], example: "User" },
            profile_image: {
              type: "string",
              format: "uri",
              example: "https://images.unsplash.com/photo-1544005313-94ddf0286df2?w=400",
            },
            createdAt: { type: "string", format: "date-time" },
            updatedAt: { type: "string", format: "date-time" },
          },
        },
        AuthUser: {
          allOf: [
            { $ref: "#/components/schemas/PublicUser" },
            {
              type: "object",
              properties: {
                token: {
                  type: "string",
                  description: "HS256 signed JWT access token",
                  example: "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...",
                },
              },
            },
          ],
        },
        Post: {
          type: "object",
          properties: {
            _id: { type: "string", example: "665f1a2b3c4d5e6f7a8b9c0e" },
            user_id: {
              oneOf: [
                { $ref: "#/components/schemas/PublicUser" },
                { type: "string" },
              ],
            },
            title: { type: "string", example: "Blush Concrete Curves" },
            description: {
              type: "string",
              example: "Minimal pastel architecture catching late-afternoon light.",
            },
            category: {
              type: "string",
              maxLength: 50,
              default: "Other",
              example: "Architecture",
              description: "Dynamic category managed via /api/categories",
            },
            tags: {
              type: "array",
              maxItems: 8,
              items: { type: "string", pattern: "^[a-z0-9-]{1,30}$" },
              example: ["pastel", "concrete", "golden-hour"],
            },
            source_url: {
              type: "string",
              format: "uri",
              maxLength: 2048,
              example: "https://unsplash.com/photos/blush-concrete-curves",
            },
            portfolio_url: {
              type: "string",
              format: "uri",
              maxLength: 2048,
              example: "https://minapark.studio",
            },
            credit: {
              type: "string",
              maxLength: 120,
              example: "Mina Park · Fujifilm X-T5",
            },
            status: { type: "string", enum: ["active", "inactive"], example: "active" },
            approve: {
              type: "string",
              enum: ["approved", "pending", "unapproved"],
              example: "approved",
            },
            image: {
              type: "string",
              format: "uri",
              example: "https://images.unsplash.com/photo-1513694203232-719a280e022f?w=1000",
            },
            reviewedBy: {
              nullable: true,
              oneOf: [
                { $ref: "#/components/schemas/PublicUser" },
                { type: "string" },
              ],
            },
            reviewedAt: { type: "string", format: "date-time", nullable: true },
            rejectionReason: { type: "string", example: "" },
            createdAt: { type: "string", format: "date-time" },
            updatedAt: { type: "string", format: "date-time" },
          },
        },
        Category: {
          type: "object",
          properties: {
            _id: { type: "string", example: "665f1a2b3c4d5e6f7a8b9c11" },
            name: { type: "string", maxLength: 50, example: "Architecture" },
            slug: { type: "string", example: "architecture" },
            description: { type: "string", maxLength: 200, example: "Spaces, geometry, and structures." },
            order: { type: "integer", example: 3 },
            isActive: { type: "boolean", example: true },
            isDefault: { type: "boolean", example: false },
            postCount: { type: "integer", example: 4 },
            createdAt: { type: "string", format: "date-time" },
            updatedAt: { type: "string", format: "date-time" },
          },
        },
        Save: {
          type: "object",
          properties: {
            _id: { type: "string", example: "665f1a2b3c4d5e6f7a8b9c0f" },
            user_id: { $ref: "#/components/schemas/PublicUser" },
            post_id: { $ref: "#/components/schemas/Post" },
            createdAt: { type: "string", format: "date-time" },
            updatedAt: { type: "string", format: "date-time" },
          },
        },
        Contact: {
          type: "object",
          properties: {
            _id: { type: "string", example: "665f1a2b3c4d5e6f7a8b9c10" },
            name: { type: "string", example: "Elena Vance" },
            email: { type: "string", format: "email", example: "elena@studio.com" },
            subject: { type: "string", example: "Featured Photographer Collaboration" },
            message: { type: "string", example: "We would love to collaborate!" },
            createdAt: { type: "string", format: "date-time" },
            updatedAt: { type: "string", format: "date-time" },
          },
        },
        ErrorResponse: {
          type: "object",
          properties: {
            success: { type: "boolean", example: false },
            statusCode: { type: "integer", example: 400 },
            message: { type: "string", example: "Validation failed" },
            error: { nullable: true },
            errorCode: { type: "string", example: "BAD_REQUEST" },
            traceId: { type: "string", example: "8a9e2d4f-3b1c-4e5a-9f6d-123456789abc" },
          },
        },
      },
    },
    paths: {
      // ======================== HEALTH ========================
      "/health": {
        get: {
          tags: ["Health"],
          summary: "Overall service health status",
          responses: {
            200: { description: "Service operational" },
            503: { description: "Service degraded or shutting down", content: { "application/json": { schema: errorRef } } },
          },
        },
      },
      "/health/liveness": {
        get: {
          tags: ["Health"],
          summary: "Process liveness probe",
          responses: { 200: { description: "Process is alive" } },
        },
      },
      "/health/readiness": {
        get: {
          tags: ["Health"],
          summary: "Database readiness probe",
          responses: {
            200: { description: "Ready to accept traffic" },
            503: { description: "Database disconnected or shutting down" },
          },
        },
      },

      // ======================== AUTH ========================
      "/api/auth/signup": {
        post: {
          tags: ["Auth"],
          summary: "Register a new user account",
          requestBody: {
            required: true,
            content: {
              "application/json": {
                schema: {
                  type: "object",
                  required: ["name", "email", "password"],
                  properties: {
                    name: { type: "string", minLength: 1, maxLength: 100, example: "Mina Park" },
                    email: { type: "string", format: "email", example: "mina@picturepink.com" },
                    password: { type: "string", minLength: 6, maxLength: 128, example: "User@123" },
                    profile_image: { type: "string", format: "uri" },
                  },
                },
              },
            },
          },
          responses: {
            201: {
              description: "User registered successfully",
              content: {
                "application/json": {
                  schema: {
                    type: "object",
                    properties: {
                      success: { type: "boolean", example: true },
                      statusCode: { type: "integer", example: 201 },
                      message: { type: "string", example: "User registered successfully" },
                      data: { $ref: "#/components/schemas/AuthUser" },
                    },
                  },
                },
              },
            },
            409: { description: "Email already in use", content: { "application/json": { schema: errorRef } } },
            422: { description: "Validation failed", content: { "application/json": { schema: errorRef } } },
          },
        },
      },
      "/api/auth/signin": {
        post: {
          tags: ["Auth"],
          summary: "Sign in with email and password",
          requestBody: {
            required: true,
            content: {
              "application/json": {
                schema: {
                  type: "object",
                  required: ["email", "password"],
                  properties: {
                    email: { type: "string", format: "email", example: "admin@picturepink.com" },
                    password: { type: "string", example: "Admin@123" },
                  },
                },
              },
            },
          },
          responses: {
            200: {
              description: "User signed in successfully",
              content: {
                "application/json": {
                  schema: {
                    type: "object",
                    properties: {
                      success: { type: "boolean", example: true },
                      statusCode: { type: "integer", example: 200 },
                      message: { type: "string", example: "User signed in successfully" },
                      data: { $ref: "#/components/schemas/AuthUser" },
                    },
                  },
                },
              },
            },
            400: { description: "Missing fields or unknown email", content: { "application/json": { schema: errorRef } } },
            401: { description: "Incorrect password", content: { "application/json": { schema: errorRef } } },
          },
        },
      },
      "/api/auth/signout": {
        post: {
          tags: ["Auth"],
          summary: "Sign out and revoke current JWT session",
          security: bearerSecurity,
          responses: {
            200: { description: "User signed out successfully" },
            401: { description: "Unauthorized", content: { "application/json": { schema: errorRef } } },
          },
        },
      },

      // ======================== USERS ========================
      "/api/users": {
        get: {
          tags: ["Users"],
          summary: "List all users (sanitized public profiles)",
          responses: {
            200: {
              description: "Users retrieved",
              content: {
                "application/json": {
                  schema: {
                    type: "object",
                    properties: {
                      success: { type: "boolean", example: true },
                      statusCode: { type: "integer", example: 200 },
                      message: { type: "string", example: "Users found" },
                      data: { type: "array", items: { $ref: "#/components/schemas/PublicUser" } },
                    },
                  },
                },
              },
            },
          },
        },
      },
      "/api/users/{id}": {
        get: {
          tags: ["Users"],
          summary: "Get a single user by ID",
          parameters: [objectIdParam("id", "User MongoDB ObjectId")],
          responses: {
            200: {
              description: "User found",
              content: {
                "application/json": {
                  schema: {
                    type: "object",
                    properties: {
                      success: { type: "boolean", example: true },
                      statusCode: { type: "integer", example: 200 },
                      message: { type: "string", example: "User found" },
                      data: { $ref: "#/components/schemas/PublicUser" },
                    },
                  },
                },
              },
            },
            400: { description: "Invalid User ID", content: { "application/json": { schema: errorRef } } },
            404: { description: "User not found", content: { "application/json": { schema: errorRef } } },
          },
        },
        put: {
          tags: ["Users"],
          summary: "Update a user profile (owner or Admin only)",
          security: bearerSecurity,
          parameters: [objectIdParam("id", "User MongoDB ObjectId")],
          requestBody: {
            required: true,
            content: {
              "application/json": {
                schema: {
                  type: "object",
                  properties: {
                    name: { type: "string", example: "Mina Park" },
                    email: { type: "string", format: "email", example: "mina@picturepink.com" },
                    profile_image: { type: "string", format: "uri" },
                    password: { type: "string", minLength: 6, description: "Optional new password" },
                  },
                },
              },
            },
          },
          responses: {
            200: { description: "User updated successfully" },
            401: { description: "Unauthorized", content: { "application/json": { schema: errorRef } } },
            403: { description: "Forbidden (not owner or admin)", content: { "application/json": { schema: errorRef } } },
            404: { description: "User not found", content: { "application/json": { schema: errorRef } } },
            409: { description: "Email already exists", content: { "application/json": { schema: errorRef } } },
          },
        },
        delete: {
          tags: ["Users"],
          summary: "Delete a user and cascade-delete their posts & saves (Admin only)",
          security: bearerSecurity,
          parameters: [objectIdParam("id", "User MongoDB ObjectId")],
          responses: {
            200: { description: "User deleted successfully" },
            401: { description: "Unauthorized", content: { "application/json": { schema: errorRef } } },
            403: { description: "Admin access required", content: { "application/json": { schema: errorRef } } },
            404: { description: "User not found", content: { "application/json": { schema: errorRef } } },
          },
        },
      },

      // ======================== POSTS ========================
      "/api/posts": {
        get: {
          tags: ["Posts"],
          summary: "List posts (public sees approved + active; Admins see all with filters & pagination)",
          security: [{}, { bearerAuth: [] }],
          parameters: [
            {
              name: "q",
              in: "query",
              schema: { type: "string" },
              description: "Search title, description, category, tags, or credit",
            },
            {
              name: "category",
              in: "query",
              schema: { type: "string", example: "Architecture" },
              description: "Filter posts by dynamic category name or slug",
            },
            {
              name: "tag",
              in: "query",
              schema: { type: "string", example: "pastel" },
              description: "Filter posts containing a normalized lowercase tag",
            },
            { name: "status", in: "query", schema: { type: "string", enum: ["active", "inactive"] } },
            { name: "approve", in: "query", schema: { type: "string", enum: ["approved", "pending", "unapproved"] } },
            { name: "date", in: "query", schema: { type: "string", format: "date", example: "2026-05-14" } },
            { name: "sort", in: "query", schema: { type: "string", enum: ["newest", "oldest"] } },
            { name: "page", in: "query", schema: { type: "integer", minimum: 1 } },
            { name: "limit", in: "query", schema: { type: "integer", minimum: 1, maximum: 100 } },
          ],
          responses: {
            200: {
              description: "Posts retrieved",
              content: {
                "application/json": {
                  schema: {
                    type: "object",
                    properties: {
                      success: { type: "boolean", example: true },
                      statusCode: { type: "integer", example: 200 },
                      message: { type: "string", example: "Posts found" },
                      data: { type: "array", items: { $ref: "#/components/schemas/Post" } },
                    },
                  },
                },
              },
            },
          },
        },
        post: {
          tags: ["Posts"],
          summary: "Create a new photo post (authenticated; approve field is Admin-only)",
          security: bearerSecurity,
          requestBody: {
            required: true,
            content: {
              "application/json": {
                schema: {
                  type: "object",
                  required: ["title", "description", "image"],
                  properties: {
                    user_id: { type: "string", description: "Optional; defaults to authenticated user" },
                    title: { type: "string", maxLength: 200, example: "Blush Concrete Curves" },
                    description: { type: "string", maxLength: 2000, example: "Minimal pastel architecture." },
                    image: {
                      type: "string",
                      format: "uri",
                      example: "https://images.unsplash.com/photo-1513694203232-719a280e022f?w=1000",
                    },
                    category: {
                      type: "string",
                      enum: [
                        "Photography",
                        "Editorial",
                        "Architecture",
                        "Nature",
                        "Minimal",
                        "Illustration",
                        "Portrait",
                        "Other",
                      ],
                      default: "Other",
                    },
                    tags: {
                      type: "array",
                      maxItems: 8,
                      items: { type: "string", pattern: "^[a-z0-9-]{1,30}$" },
                      example: ["pastel", "minimal"],
                    },
                    source_url: { type: "string", format: "uri", maxLength: 2048 },
                    portfolio_url: { type: "string", format: "uri", maxLength: 2048 },
                    credit: { type: "string", maxLength: 120, example: "Mina Park · 35mm" },
                    status: { type: "string", enum: ["active", "inactive"], default: "active" },
                    approve: {
                      type: "string",
                      enum: ["approved", "pending", "unapproved"],
                      description: "Admin-only; regular users always start as pending",
                    },
                  },
                },
              },
            },
          },
          responses: {
            201: { description: "Post created successfully" },
            400: { description: "Missing required fields", content: { "application/json": { schema: errorRef } } },
            401: { description: "Unauthorized", content: { "application/json": { schema: errorRef } } },
            403: { description: "Forbidden", content: { "application/json": { schema: errorRef } } },
            422: { description: "Validation failed", content: { "application/json": { schema: errorRef } } },
          },
        },
      },
      "/api/posts/meta": {
        get: {
          tags: ["Posts"],
          summary: "Get available post categories and popular tags with counts for public posts",
          responses: {
            200: {
              description: "Post metadata retrieved",
              content: {
                "application/json": {
                  schema: {
                    type: "object",
                    properties: {
                      success: { type: "boolean", example: true },
                      statusCode: { type: "integer", example: 200 },
                      message: { type: "string", example: "Post metadata found" },
                      data: {
                        type: "object",
                        properties: {
                          categories: {
                            type: "array",
                            items: {
                              type: "object",
                              properties: {
                                name: { type: "string", example: "Architecture" },
                                count: { type: "integer", example: 4 },
                              },
                            },
                          },
                          popularTags: {
                            type: "array",
                            items: {
                              type: "object",
                              properties: {
                                tag: { type: "string", example: "pastel" },
                                count: { type: "integer", example: 6 },
                              },
                            },
                          },
                        },
                      },
                    },
                  },
                },
              },
            },
          },
        },
      },
      "/api/posts/user/{user_id}": {
        get: {
          tags: ["Posts"],
          summary: "List posts for a user (owner/Admin sees all; public sees approved + active)",
          security: [{}, { bearerAuth: [] }],
          parameters: [
            objectIdParam("user_id", "Target User MongoDB ObjectId"),
            { name: "q", in: "query", schema: { type: "string" }, description: "Search title, description, category, tags, or credit" },
            { name: "category", in: "query", schema: { type: "string" }, description: "Filter by category" },
            { name: "tag", in: "query", schema: { type: "string" }, description: "Filter by tag" },
          ],
          responses: {
            200: { description: "User posts retrieved" },
            400: { description: "Invalid User ID", content: { "application/json": { schema: errorRef } } },
            404: { description: "User not found", content: { "application/json": { schema: errorRef } } },
          },
        },
      },
      "/api/posts/{id}": {
        get: {
          tags: ["Posts"],
          summary: "Get a single post by ID (enforces visibility for non-public posts)",
          security: [{}, { bearerAuth: [] }],
          parameters: [objectIdParam("id", "Post MongoDB ObjectId")],
          responses: {
            200: {
              description: "Post found",
              content: {
                "application/json": {
                  schema: {
                    type: "object",
                    properties: {
                      success: { type: "boolean", example: true },
                      statusCode: { type: "integer", example: 200 },
                      message: { type: "string", example: "Post found" },
                      data: { $ref: "#/components/schemas/Post" },
                    },
                  },
                },
              },
            },
            400: { description: "Invalid Post ID", content: { "application/json": { schema: errorRef } } },
            404: { description: "Post not found", content: { "application/json": { schema: errorRef } } },
          },
        },
        put: {
          tags: ["Posts"],
          summary: "Update a post (owner or Admin; changing approve/rejectionReason is Admin-only)",
          security: bearerSecurity,
          parameters: [objectIdParam("id", "Post MongoDB ObjectId")],
          requestBody: {
            required: true,
            content: {
              "application/json": {
                schema: {
                  type: "object",
                  properties: {
                    title: { type: "string", maxLength: 200 },
                    description: { type: "string", maxLength: 2000 },
                    image: { type: "string", format: "uri" },
                    category: {
                      type: "string",
                      enum: [
                        "Photography",
                        "Editorial",
                        "Architecture",
                        "Nature",
                        "Minimal",
                        "Illustration",
                        "Portrait",
                        "Other",
                      ],
                    },
                    tags: {
                      type: "array",
                      maxItems: 8,
                      items: { type: "string", pattern: "^[a-z0-9-]{1,30}$" },
                    },
                    source_url: { type: "string", format: "uri", maxLength: 2048 },
                    portfolio_url: { type: "string", format: "uri", maxLength: 2048 },
                    credit: { type: "string", maxLength: 120 },
                    status: { type: "string", enum: ["active", "inactive"] },
                    approve: { type: "string", enum: ["approved", "pending", "unapproved"] },
                    rejectionReason: { type: "string", maxLength: 500 },
                  },
                },
              },
            },
          },
          responses: {
            200: { description: "Post updated successfully" },
            401: { description: "Unauthorized", content: { "application/json": { schema: errorRef } } },
            403: { description: "Forbidden", content: { "application/json": { schema: errorRef } } },
            404: { description: "Post not found", content: { "application/json": { schema: errorRef } } },
          },
        },
        delete: {
          tags: ["Posts"],
          summary: "Soft-delete a post and remove associated saves (owner or Admin)",
          security: bearerSecurity,
          parameters: [objectIdParam("id", "Post MongoDB ObjectId")],
          responses: {
            200: { description: "Post deleted successfully" },
            401: { description: "Unauthorized", content: { "application/json": { schema: errorRef } } },
            403: { description: "Forbidden", content: { "application/json": { schema: errorRef } } },
            404: { description: "Post not found", content: { "application/json": { schema: errorRef } } },
          },
        },
      },
      "/api/posts/{id}/restore": {
        post: {
          tags: ["Posts"],
          summary: "Restore a soft-deleted post (Admin only)",
          security: bearerSecurity,
          parameters: [objectIdParam("id", "Soft-deleted Post MongoDB ObjectId")],
          responses: {
            200: { description: "Post restored successfully" },
            401: { description: "Unauthorized", content: { "application/json": { schema: errorRef } } },
            403: { description: "Admin access required", content: { "application/json": { schema: errorRef } } },
            404: { description: "Deleted post not found", content: { "application/json": { schema: errorRef } } },
          },
        },
      },

      // ======================== CATEGORIES ========================
      "/api/categories": {
        get: {
          tags: ["Categories"],
          summary: "List dynamic categories (public sees active; Admins can pass includeInactive=true & withCounts=true)",
          security: [{}, { bearerAuth: [] }],
          parameters: [
            { name: "includeInactive", in: "query", schema: { type: "boolean" }, description: "Admin-only: include disabled categories" },
            { name: "withCounts", in: "query", schema: { type: "boolean" }, description: "Include postCount for each category" },
          ],
          responses: {
            200: {
              description: "Categories retrieved",
              content: {
                "application/json": {
                  schema: {
                    type: "object",
                    properties: {
                      success: { type: "boolean", example: true },
                      statusCode: { type: "integer", example: 200 },
                      message: { type: "string", example: "Categories found" },
                      data: { type: "array", items: { $ref: "#/components/schemas/Category" } },
                    },
                  },
                },
              },
            },
          },
        },
        post: {
          tags: ["Categories"],
          summary: "Create a new dynamic category (Admin only)",
          security: bearerSecurity,
          requestBody: {
            required: true,
            content: {
              "application/json": {
                schema: {
                  type: "object",
                  required: ["name"],
                  properties: {
                    name: { type: "string", maxLength: 50, example: "Street Art" },
                    description: { type: "string", maxLength: 200 },
                    order: { type: "integer", minimum: 0, maximum: 9999 },
                    isActive: { type: "boolean", default: true },
                  },
                },
              },
            },
          },
          responses: {
            201: { description: "Category created successfully" },
            401: { description: "Unauthorized", content: { "application/json": { schema: errorRef } } },
            403: { description: "Admin access required", content: { "application/json": { schema: errorRef } } },
            409: { description: "Duplicate category", content: { "application/json": { schema: errorRef } } },
            422: { description: "Validation failed", content: { "application/json": { schema: errorRef } } },
          },
        },
      },
      "/api/categories/{id}": {
        put: {
          tags: ["Categories"],
          summary: "Update a category (Admin only; renaming cascades to existing posts)",
          security: bearerSecurity,
          parameters: [objectIdParam("id", "Category MongoDB ObjectId")],
          requestBody: {
            required: true,
            content: {
              "application/json": {
                schema: {
                  type: "object",
                  properties: {
                    name: { type: "string", maxLength: 50 },
                    description: { type: "string", maxLength: 200 },
                    order: { type: "integer", minimum: 0, maximum: 9999 },
                    isActive: { type: "boolean" },
                  },
                },
              },
            },
          },
          responses: {
            200: { description: "Category updated successfully" },
            400: { description: "Invalid ID or protected default category", content: { "application/json": { schema: errorRef } } },
            403: { description: "Admin access required", content: { "application/json": { schema: errorRef } } },
            404: { description: "Category not found", content: { "application/json": { schema: errorRef } } },
            409: { description: "Duplicate category", content: { "application/json": { schema: errorRef } } },
          },
        },
        delete: {
          tags: ["Categories"],
          summary: "Delete a category and safely reassign its posts to 'Other' (Admin only)",
          security: bearerSecurity,
          parameters: [objectIdParam("id", "Category MongoDB ObjectId")],
          responses: {
            200: { description: "Category deleted successfully" },
            400: { description: "Invalid ID or protected default category", content: { "application/json": { schema: errorRef } } },
            403: { description: "Admin access required", content: { "application/json": { schema: errorRef } } },
            404: { description: "Category not found", content: { "application/json": { schema: errorRef } } },
          },
        },
      },

      // ======================== SAVES ========================
      "/api/saves": {
        post: {
          tags: ["Saves"],
          summary: "Toggle saving/unsaving a post for the authenticated user",
          security: bearerSecurity,
          requestBody: {
            required: true,
            content: {
              "application/json": {
                schema: {
                  type: "object",
                  required: ["post_id"],
                  properties: {
                    user_id: { type: "string", description: "Optional; defaults to authenticated user" },
                    post_id: { type: "string", example: "665f1a2b3c4d5e6f7a8b9c0e" },
                  },
                },
              },
            },
          },
          responses: {
            201: { description: "Save created" },
            200: { description: "Existing save removed (unfavourited)" },
            401: { description: "Unauthorized", content: { "application/json": { schema: errorRef } } },
            403: { description: "Forbidden", content: { "application/json": { schema: errorRef } } },
            404: { description: "Post or User not found", content: { "application/json": { schema: errorRef } } },
          },
        },
      },
      "/api/saves/user/{user_id}": {
        get: {
          tags: ["Saves"],
          summary: "List all saved posts for a user (owner or Admin only)",
          security: bearerSecurity,
          parameters: [objectIdParam("user_id", "User MongoDB ObjectId")],
          responses: {
            200: { description: "Saved posts retrieved" },
            401: { description: "Unauthorized", content: { "application/json": { schema: errorRef } } },
            403: { description: "Forbidden", content: { "application/json": { schema: errorRef } } },
            404: { description: "User not found", content: { "application/json": { schema: errorRef } } },
          },
        },
      },

      // ======================== CONTACTS ========================
      "/api/contacts": {
        get: {
          tags: ["Contacts"],
          summary: "List all contact messages",
          responses: {
            200: {
              description: "Contacts retrieved",
              content: {
                "application/json": {
                  schema: {
                    type: "object",
                    properties: {
                      success: { type: "boolean", example: true },
                      statusCode: { type: "integer", example: 200 },
                      message: { type: "string", example: "Contacts found" },
                      data: { type: "array", items: { $ref: "#/components/schemas/Contact" } },
                    },
                  },
                },
              },
            },
          },
        },
        post: {
          tags: ["Contacts"],
          summary: "Submit a new contact message",
          requestBody: {
            required: true,
            content: {
              "application/json": {
                schema: {
                  type: "object",
                  required: ["name", "email", "subject", "message"],
                  properties: {
                    name: { type: "string", maxLength: 100, example: "Elena Vance" },
                    email: { type: "string", format: "email", example: "elena@studio.com" },
                    subject: { type: "string", maxLength: 200, example: "Partnership" },
                    message: { type: "string", maxLength: 5000, example: "Let's collaborate!" },
                  },
                },
              },
            },
          },
          responses: {
            201: { description: "Contact message sent successfully" },
            400: { description: "Missing required field", content: { "application/json": { schema: errorRef } } },
            422: { description: "Validation failed", content: { "application/json": { schema: errorRef } } },
          },
        },
      },
      "/api/contacts/{id}": {
        delete: {
          tags: ["Contacts"],
          summary: "Delete a contact message (Admin only)",
          security: bearerSecurity,
          parameters: [objectIdParam("id", "Contact MongoDB ObjectId")],
          responses: {
            200: { description: "Contact deleted successfully" },
            401: { description: "Unauthorized", content: { "application/json": { schema: errorRef } } },
            403: { description: "Admin access required", content: { "application/json": { schema: errorRef } } },
            404: { description: "Contact not found", content: { "application/json": { schema: errorRef } } },
          },
        },
      },
    },
  };
};
