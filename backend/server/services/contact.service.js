import Contact from "../models/contact.model.js";
import {
  BadRequestError,
  NotFoundError,
  UnprocessableEntityError,
} from "../core/errors.js";
import { toContactResponse } from "../utils/dto.js";
import {
  isNonEmptyString,
  isValidEmail,
  isValidObjectId,
  normalizeEmail,
  normalizeString,
  validateLength,
} from "../utils/validation.js";
import { emitContactEvent } from "../utils/socketioFunctions.js";

export class ContactService {
  async getAllContacts() {
    const contacts = await Contact.find().sort({ createdAt: -1 });
    return contacts.map(toContactResponse);
  }

  async createContact({ name, email, subject, message } = {}) {
    if (!isNonEmptyString(name)) {
      throw new BadRequestError("Name is required");
    }
    if (!validateLength(name, { min: 1, max: 100 })) {
      throw new UnprocessableEntityError("Name must be 1-100 characters.");
    }

    if (!isNonEmptyString(email)) {
      throw new BadRequestError("Email is required");
    }
    if (!isValidEmail(email)) {
      throw new UnprocessableEntityError("Invalid email address.");
    }

    if (!isNonEmptyString(subject)) {
      throw new BadRequestError("Subject is required");
    }
    if (!validateLength(subject, { min: 1, max: 200 })) {
      throw new UnprocessableEntityError("Subject must be 1-200 characters.");
    }

    if (!isNonEmptyString(message)) {
      throw new BadRequestError("Message is required");
    }
    if (!validateLength(message, { min: 1, max: 5000 })) {
      throw new UnprocessableEntityError("Message must be 1-5000 characters.");
    }

    const newContact = new Contact({
      name: normalizeString(name),
      email: normalizeEmail(email),
      subject: normalizeString(subject),
      message: normalizeString(message),
    });

    const savedContact = await newContact.save();
    const formattedContact = toContactResponse(savedContact);

    emitContactEvent("contactCreated", formattedContact);

    return formattedContact;
  }

  async deleteContact(id) {
    if (!isValidObjectId(id)) {
      throw new BadRequestError("Contact ID is invalid");
    }

    const contact = await Contact.findByIdAndDelete(id);
    if (!contact) {
      throw new NotFoundError("Contact not found");
    }

    emitContactEvent("contactDeleted", id);
  }
}

export const contactService = new ContactService();
