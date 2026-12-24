import { Contact } from "../models/Contact.js";
import { asyncHandler } from "../utils/asyncHandler.js";
import { ApiError } from "../utils/ApiError.js";
import {
  optionalString,
  pickAllowed,
  requireObjectId,
  searchRegExp,
  v,
} from "../utils/validate.js";

const contactFields = {
  name: v.string(200),
  email: v.string(200),
  phone: v.string(50),
  company: v.string(200),
  title: v.string(200),
  tags: v.stringArray(),
  notes: v.string(5000),
  favorite: v.boolean,
};

export const getContacts = asyncHandler(async (req, res) => {
  const filter = { owner: req.user._id };
  const tag = optionalString(req.query.tag, "tag", { max: 100 });
  const search = optionalString(req.query.search, "search", { max: 200 });

  if (tag) filter.tags = tag;
  if (search) {
    const rx = searchRegExp(search);
    filter.$or = [{ name: rx }, { email: rx }, { company: rx }];
  }

  const contacts = await Contact.find(filter).sort({
    favorite: -1,
    name: 1,
  });
  res.json({ success: true, count: contacts.length, contacts });
});

export const getContact = asyncHandler(async (req, res) => {
  const contact = await Contact.findOne({
    _id: requireObjectId(req.params.id),
    owner: req.user._id,
  });

  if (!contact) throw new ApiError(404, "Contact not found");

  res.json({ success: true, contact });
});

export const createContact = asyncHandler(async (req, res) => {
  const data = pickAllowed(req.body, contactFields);
  const contact = await Contact.create({ ...data, owner: req.user._id });
  res.status(201).json({ success: true, contact });
});

export const updateContact = asyncHandler(async (req, res) => {
  const updates = pickAllowed(req.body, contactFields);
  const contact = await Contact.findOneAndUpdate(
    { _id: requireObjectId(req.params.id), owner: req.user._id },
    { $set: updates },
    { new: true, runValidators: true },
  );
  if (!contact) throw new ApiError(404, "Contact not found");
  res.json({ success: true, contact });
});

export const deleteContact = asyncHandler(async (req, res) => {
  const contact = await Contact.findOneAndDelete({
    _id: requireObjectId(req.params.id),
    owner: req.user._id,
  });
  if (!contact) {
    throw new ApiError(404, "Contact not found");
  }
  res.json({ success: true, message: "Contact deleted" });
});
