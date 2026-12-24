import { Note } from "./../models/Note.js";
import { asyncHandler } from "../utils/asyncHandler.js";
import { ApiError } from "../utils/ApiError.js";
import {
  optionalObjectId,
  optionalString,
  pickAllowed,
  requireObjectId,
  searchRegExp,
  v,
} from "../utils/validate.js";

const noteFields = {
  content: v.string(10000),
  lead: v.objectId,
  contact: v.objectId,
  pinned: v.boolean,
};

export const getNotes = asyncHandler(async (req, res) => {
  const filter = { owner: req.user._id };
  const lead = optionalObjectId(req.query.lead, "lead");
  const contact = optionalObjectId(req.query.contact, "contact");
  const search = optionalString(req.query.search, "search", { max: 200 });
  if (lead) filter.lead = lead;
  if (contact) filter.contact = contact;
  if (search) filter.content = searchRegExp(search);

  const notes = await Note.find(filter)
    .sort({ pinned: -1, createdAt: -1 })
    .populate("lead", "name company")
    .populate("contact", "name company");

  res.json({ success: true, count: notes.length, notes });
});

export const createNote = asyncHandler(async (req, res) => {
  const data = pickAllowed(req.body, noteFields);
  if (!data.content) throw new ApiError(400, "Content is required");

  const note = await Note.create({
    owner: req.user._id,
    content: data.content,
    lead: data.lead ?? null,
    contact: data.contact ?? null,
    pinned: data.pinned ?? false,
  });
  res.status(201).json({ success: true, note });
});

export const updateNote = asyncHandler(async (req, res) => {
  const updates = pickAllowed(req.body, noteFields);

  const note = await Note.findOneAndUpdate(
    { owner: req.user._id, _id: requireObjectId(req.params.id) },
    { $set: updates },
    { new: true, runValidators: true },
  );
  if (!note) throw new ApiError(404, "Note not found");

  res.json({ success: true, note });
});

export const deleteNote = asyncHandler(async (req, res) => {
  const note = await Note.findOneAndDelete({
    _id: requireObjectId(req.params.id),
    owner: req.user._id,
  });
  if (!note) {
    throw new ApiError(404, "Note not found");
  }
  res.json({ success: true, message: "Note deleted" });
});
