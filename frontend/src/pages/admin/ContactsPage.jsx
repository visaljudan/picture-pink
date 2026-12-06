import { useMemo, useState } from "react";
import AdminLayout from "../../layouts/AdminLayout";
import { useContactsHook } from "../../hooks/useContact";
import { useBodyScrollLock } from "../../hooks/useBodyScrollLock";
import { BiSearch, BiTrash } from "react-icons/bi";
import moment from "moment";
import { FaTimes } from "react-icons/fa";
import axios, { getApiErrorMessage } from "../../api/axios";
import { filterContacts } from "../../utils/filters";

const fieldClass =
  "w-full rounded-xl px-3.5 py-2 text-sm bg-white dark:bg-[#14141A] border border-zinc-200/80 dark:border-zinc-800 text-zinc-900 dark:text-zinc-100 placeholder-zinc-400 focus:outline-none focus:ring-2 focus:ring-pink-500/25 focus:border-pink-400 transition";

const ContactsPage = () => {
  const { contacts, loading: contactsLoading, error: contactsError } =
    useContactsHook();
  const [searchText, setSearchText] = useState("");
  const [selectedDate, setSelectedDate] = useState("");
  const [selectedContact, setSelectedContact] = useState(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [isDelete, setIsDelete] = useState(false);

  useBodyScrollLock(isDelete);

  const handleDelete = (id) => {
    const target = contacts.find((contact) => contact._id === id);
    if (!target) return;
    setSelectedContact(target);
    setError("");
    setIsDelete(true);
  };

  const handleConfirmDelete = async () => {
    if (!selectedContact?._id) return;
    setLoading(true);
    setError("");
    try {
      await axios.delete(`/contacts/${selectedContact._id}`);
      handleCloseModal();
    } catch (err) {
      setError(getApiErrorMessage(err, "Failed to delete contact."));
    } finally {
      setLoading(false);
    }
  };

  const handleCloseModal = () => {
    setIsDelete(false);
    setSelectedContact(null);
    setError("");
  };

  const filteredContacts = useMemo(
    () => filterContacts(contacts, { searchText, selectedDate }),
    [contacts, searchText, selectedDate]
  );

  return (
    <AdminLayout page="contacts">
      <div className="space-y-6">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-zinc-900 dark:text-zinc-100">
            Contacts
          </h1>
          <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-0.5">
            {filteredContacts.length}{" "}
            {filteredContacts.length === 1 ? "message" : "messages"}
          </p>
        </div>

        <div className="flex flex-col sm:flex-row items-center gap-3">
          <div className="relative flex-1 w-full">
            <BiSearch className="absolute left-3.5 top-1/2 -translate-y-1/2 text-zinc-400" />
            <input
              type="text"
              aria-label="Search contacts"
              placeholder="Search by name, email, subject, or message..."
              value={searchText}
              onChange={(e) => setSearchText(e.target.value)}
              className={`${fieldClass} pl-9`}
            />
          </div>
          <input
            type="date"
            aria-label="Filter by date"
            value={selectedDate}
            onChange={(e) => setSelectedDate(e.target.value)}
            className={`${fieldClass} sm:w-52`}
          />
        </div>

        <div className="rounded-3xl border border-zinc-200/80 dark:border-zinc-800 bg-white dark:bg-[#14141A] overflow-hidden">
          <div className="overflow-x-auto">
            <table className="min-w-full text-left text-sm">
              <thead className="border-b border-zinc-200/80 dark:border-zinc-800 text-xs text-zinc-500 dark:text-zinc-400">
                <tr>
                  <th className="py-3.5 px-4 font-medium">Sender</th>
                  <th className="py-3.5 px-4 font-medium">Subject</th>
                  <th className="py-3.5 px-4 font-medium">Message</th>
                  <th className="py-3.5 px-4 font-medium">Date</th>
                  <th className="py-3.5 px-4 font-medium text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-100 dark:divide-zinc-800/70">
                {contactsLoading ? (
                  <tr>
                    <td className="py-10 text-center text-sm text-zinc-500" colSpan={5}>
                      Loading contacts...
                    </td>
                  </tr>
                ) : contactsError ? (
                  <tr>
                    <td className="py-10 text-center text-sm text-rose-500" colSpan={5}>
                      {contactsError}
                    </td>
                  </tr>
                ) : filteredContacts.length === 0 ? (
                  <tr>
                    <td className="py-10 text-center text-sm text-zinc-500" colSpan={5}>
                      No messages found.
                    </td>
                  </tr>
                ) : (
                  filteredContacts.map((contact) => (
                    <tr
                      key={contact._id}
                      className="hover:bg-zinc-50/80 dark:hover:bg-zinc-800/30 transition"
                    >
                      <td className="py-3 px-4">
                        <p className="font-semibold text-zinc-900 dark:text-zinc-100">
                          {contact.name}
                        </p>
                        <p className="text-xs text-zinc-500 dark:text-zinc-400">
                          {contact.email}
                        </p>
                      </td>
                      <td className="py-3 px-4 font-medium text-zinc-800 dark:text-zinc-200">
                        {contact.subject}
                      </td>
                      <td className="py-3 px-4 text-xs text-zinc-500 dark:text-zinc-400 max-w-sm">
                        {contact.message}
                      </td>
                      <td className="py-3 px-4 text-xs text-zinc-500 dark:text-zinc-400 whitespace-nowrap">
                        {moment(contact.createdAt).format("MMM D, YYYY")}
                      </td>
                      <td className="py-3 px-4 text-right">
                        <button
                          type="button"
                          aria-label={`Delete message from ${contact.name}`}
                          onClick={() => handleDelete(contact._id)}
                          className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-rose-200 dark:border-rose-900/60 text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/50 transition"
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

      {isDelete && (
        <div
          className="fixed inset-0 bg-black/70 backdrop-blur-sm flex items-center justify-center z-50 p-4"
          onClick={handleCloseModal}
        >
          <div
            className="bg-white dark:bg-[#14141A] border border-zinc-200/80 dark:border-zinc-800 p-6 relative w-full max-w-sm rounded-3xl shadow-2xl space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-bold text-zinc-900 dark:text-zinc-100">
                Delete Contact
              </h2>
              <button
                type="button"
                aria-label="Close delete modal"
                onClick={handleCloseModal}
                className="h-8 w-8 rounded-full border border-zinc-200 dark:border-zinc-800 flex items-center justify-center text-zinc-500"
              >
                <FaTimes />
              </button>
            </div>
            <p className="text-sm text-zinc-600 dark:text-zinc-400">
              Are you sure you want to delete the message from{" "}
              {selectedContact?.name}?
            </p>
            {error && <p className="text-rose-600 text-xs">{error}</p>}
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={handleCloseModal}
                className="px-4 py-2 rounded-xl border border-zinc-200 dark:border-zinc-800 text-xs font-medium text-zinc-600 dark:text-zinc-300"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleConfirmDelete}
                className="px-4 py-2 rounded-xl bg-rose-600 text-white text-xs font-semibold hover:bg-rose-700 disabled:opacity-50"
                disabled={loading}
              >
                {loading ? "Deleting..." : "Delete"}
              </button>
            </div>
          </div>
        </div>
      )}
    </AdminLayout>
  );
};

export default ContactsPage;
