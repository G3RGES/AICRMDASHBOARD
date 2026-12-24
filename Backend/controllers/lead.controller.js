import { Lead, LEAD_STATUSES, LEAD_PRIORITIES } from "../models/Lead.js";
import { asyncHandler } from "../utils/asyncHandler.js";
import { ApiError } from "../utils/ApiError.js";
import {
  optionalEnum,
  optionalString,
  pickAllowed,
  requireObjectId,
  searchRegExp,
  v,
} from "../utils/validate.js";

const LEAD_SOURCES = [
  "Website",
  "Referral",
  "Social Media",
  "Event",
  "Cold Outreach",
  "Other",
];

// Whitelisted, type-checked lead fields. owner/aiSummary/aiRiskScore are
// server-controlled and can never be set from the request body.
const leadFields = {
  name: v.string(200),
  email: v.string(200),
  phone: v.string(50),
  company: v.string(200),
  status: v.enum(LEAD_STATUSES),
  priority: v.enum(LEAD_PRIORITIES),
  source: v.enum(LEAD_SOURCES),
  value: v.number,
  notes: v.string(5000),
  tags: v.stringArray(),
  order: v.number,
};

export const getLeads = asyncHandler(async (req, res) => {
  const filter = { owner: req.user._id };
  const status = optionalEnum(req.query.status, LEAD_STATUSES, "status");
  const priority = optionalEnum(req.query.priority, LEAD_PRIORITIES, "priority");
  const source = optionalEnum(req.query.source, LEAD_SOURCES, "source");
  const search = optionalString(req.query.search, "search", { max: 200 });
  if (status) filter.status = status;
  if (priority) filter.priority = priority;
  if (source) filter.source = source;
  if (search) {
    const rx = searchRegExp(search);
    filter.$or = [{ name: rx }, { company: rx }, { email: rx }];
  }

  const leads = await Lead.find(filter).sort({ order: 1, createdAt: -1 });
  res.json({ success: true, count: leads.length, leads });
});

export const getLead = asyncHandler(async (req, res) => {
  const lead = await Lead.findOne({
    _id: requireObjectId(req.params.id),
    owner: req.user._id,
  });
  if (!lead) {
    throw new ApiError(404, "Lead not found");
  }
  res.json({ success: true, lead });
});

export const createLead = asyncHandler(async (req, res) => {
  const data = pickAllowed(req.body, leadFields);
  const lead = await Lead.create({ ...data, owner: req.user._id });
  res.status(201).json({ success: true, lead });
});

export const updateLead = asyncHandler(async (req, res) => {
  const updates = pickAllowed(req.body, leadFields);
  const lead = await Lead.findOneAndUpdate(
    { _id: requireObjectId(req.params.id), owner: req.user._id },
    { $set: updates },
    { new: true, runValidators: true },
  );
  if (!lead) {
    throw new ApiError(404, "Lead not found");
  }
  res.json({ success: true, lead });
});

export const deleteLead = asyncHandler(async (req, res) => {
  const lead = await Lead.findOneAndDelete({
    _id: requireObjectId(req.params.id),
    owner: req.user._id,
  });
  if (!lead) {
    throw new ApiError(404, "Lead not found");
  }
  res.json({ success: true, message: "Lead deleted" });
});

export const reorderLeads = asyncHandler(async (req, res) => {
  const { updates } = req.body ?? {};

  if (!Array.isArray(updates) || updates.length > 500) {
    throw new ApiError(400, "updates must be an array of at most 500 items");
  }

  const sanitized = updates.map((u) => {
    if (!u || typeof u !== "object" || Array.isArray(u)) {
      throw new ApiError(400, "each update must be an object");
    }
    return {
      id: requireObjectId(u.id, "updates[].id"),
      status: optionalEnum(u.status, LEAD_STATUSES, "updates[].status"),
      order: u.order === undefined ? undefined : v.number(u.order, "order"),
    };
  });

  await Promise.all(
    sanitized.map((u) => {
      const set = {};
      if (u.status !== undefined) set.status = u.status;
      if (u.order !== undefined) set.order = u.order;
      return Lead.updateOne(
        { _id: u.id, owner: req.user._id },
        { $set: set },
      );
    }),
  );

  res.json({ success: true, message: "Pipeline updated" });
});
