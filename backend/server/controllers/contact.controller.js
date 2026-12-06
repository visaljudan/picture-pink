import { contactService } from "../services/contact.service.js";
import { asyncHandler } from "../utils/asyncHandler.js";
import { sendSuccess } from "../utils/response.js";

export const getAllContacts = asyncHandler(async (_req, res) => {
  const contacts = await contactService.getAllContacts();
  return sendSuccess(
    res,
    200,
    contacts.length > 0 ? "Contacts found" : "No records found!",
    contacts
  );
});

export const createContacts = asyncHandler(async (req, res) => {
  const contact = await contactService.createContact(req.body);
  return sendSuccess(res, 201, "Contact sent successfully", contact);
});

export const deleteContact = asyncHandler(async (req, res) => {
  await contactService.deleteContact(req.params.id);
  return sendSuccess(res, 200, "Contact deleted successfully");
});
