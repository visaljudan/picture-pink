import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import axios, { getApiErrorMessage } from "../api/axios";
import socket from "../api/socket";
import { POST_CATEGORIES } from "../utils/postTaxonomy";
import {
  applyCategoryUpsert,
  removeById,
  sortCategories,
} from "../utils/filters";

export const useCategoriesHook = ({
  includeInactive = false,
  withCounts = false,
} = {}) => {
  const [categories, setCategories] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const includeInactiveRef = useRef(includeInactive);
  const withCountsRef = useRef(withCounts);

  useEffect(() => {
    includeInactiveRef.current = includeInactive;
    withCountsRef.current = withCounts;
  }, [includeInactive, withCounts]);

  const fetchCategories = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const params = {};
      if (includeInactive) params.includeInactive = true;
      if (withCounts) params.withCounts = true;

      const response = await axios.get("/categories", {
        params: Object.keys(params).length > 0 ? params : undefined,
      });
      const data = response.data?.data;
      setCategories(sortCategories(Array.isArray(data) ? data : []));
    } catch (err) {
      setError(getApiErrorMessage(err, "Failed to load categories."));
    } finally {
      setLoading(false);
    }
  }, [includeInactive, withCounts]);

  useEffect(() => {
    fetchCategories();
  }, [fetchCategories]);

  useEffect(() => {
    const handleCreated = (created) => {
      if (withCountsRef.current) {
        fetchCategories();
        return;
      }
      setCategories((prev) =>
        applyCategoryUpsert(prev, created, {
          includeInactive: includeInactiveRef.current,
        })
      );
    };

    const handleUpdated = (updated) => {
      if (withCountsRef.current) {
        fetchCategories();
        return;
      }
      setCategories((prev) =>
        applyCategoryUpsert(prev, updated, {
          includeInactive: includeInactiveRef.current,
        })
      );
    };

    const handleDeleted = (deletedId) => {
      if (withCountsRef.current) {
        fetchCategories();
        return;
      }
      setCategories((prev) => removeById(prev, deletedId));
    };

    socket.on("categoryCreated", handleCreated);
    socket.on("categoryUpdated", handleUpdated);
    socket.on("categoryDeleted", handleDeleted);

    return () => {
      socket.off("categoryCreated", handleCreated);
      socket.off("categoryUpdated", handleUpdated);
      socket.off("categoryDeleted", handleDeleted);
    };
  }, [fetchCategories]);

  const categoryNames = useMemo(() => {
    const active = categories
      .filter((c) => c?.name && (includeInactive || c.isActive !== false))
      .map((c) => c.name);
    return active.length > 0 ? active : [...POST_CATEGORIES];
  }, [categories, includeInactive]);

  return {
    categories,
    categoryNames,
    loading,
    error,
    refetch: fetchCategories,
  };
};
