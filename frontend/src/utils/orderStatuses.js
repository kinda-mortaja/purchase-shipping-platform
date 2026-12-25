export const allowedStatuses = {
  pending: ["under_review", "approved", "cancelled"],
  under_review: ["approved", "cancelled"],
  approved: ["purchasing", "purchased", "cancelled"],
  purchasing: ["purchased"],
};

export const orderStatuses = [
  "pending",
  "under_review",
  "approved",
  "purchasing",
  "purchased",
  "cancelled",
];
