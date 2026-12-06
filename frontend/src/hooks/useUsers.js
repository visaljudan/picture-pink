import { useCallback, useEffect, useState } from "react";
import axios, { getApiErrorMessage } from "../api/axios";
import socket from "../api/socket";
import { removeById, updateById, upsertById } from "../utils/filters";

export const useUsersHook = () => {
  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const fetchUsers = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const response = await axios.get("/users");
      const data = response.data?.data;
      setUsers(Array.isArray(data) ? data : []);
    } catch (err) {
      setError(getApiErrorMessage(err, "Failed to load users."));
      setUsers([]);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchUsers();
  }, [fetchUsers]);

  useEffect(() => {
    const handleUserCreated = (newUser) => {
      setUsers((prev) => upsertById(prev, newUser));
    };

    const handleUserUpdated = (updatedUser) => {
      setUsers((prev) => updateById(prev, updatedUser));
    };

    const handleUserDeleted = (deletedUserId) => {
      setUsers((prev) => removeById(prev, deletedUserId));
    };

    socket.on("userCreated", handleUserCreated);
    socket.on("userUpdated", handleUserUpdated);
    socket.on("userDeleted", handleUserDeleted);

    return () => {
      socket.off("userCreated", handleUserCreated);
      socket.off("userUpdated", handleUserUpdated);
      socket.off("userDeleted", handleUserDeleted);
    };
  }, []);

  return { users, loading, error, fetchUsers };
};
