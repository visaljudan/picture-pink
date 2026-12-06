import { useCallback, useEffect, useState } from "react";
import axios, { getApiErrorMessage } from "../api/axios";
import socket from "../api/socket";
import { removeById, updateById, upsertById } from "../utils/filters";

export const useContactsHook = () => {
  const [contacts, setContacts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const fetchContacts = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const response = await axios.get("/contacts");
      const data = response.data?.data;
      setContacts(Array.isArray(data) ? data : []);
    } catch (err) {
      setError(getApiErrorMessage(err, "Failed to load contacts."));
      setContacts([]);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchContacts();
  }, [fetchContacts]);

  useEffect(() => {
    const handleContactCreated = (newContact) => {
      setContacts((prev) => upsertById(prev, newContact));
    };

    const handleContactUpdated = (updatedContact) => {
      setContacts((prev) => updateById(prev, updatedContact));
    };

    const handleContactDeleted = (deletedContactId) => {
      setContacts((prev) => removeById(prev, deletedContactId));
    };

    socket.on("contactCreated", handleContactCreated);
    socket.on("contactUpdated", handleContactUpdated);
    socket.on("contactDeleted", handleContactDeleted);

    return () => {
      socket.off("contactCreated", handleContactCreated);
      socket.off("contactUpdated", handleContactUpdated);
      socket.off("contactDeleted", handleContactDeleted);
    };
  }, []);

  return { contacts, loading, error, fetchContacts };
};
