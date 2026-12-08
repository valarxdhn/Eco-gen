import { z } from "zod";

export const REPORT_CATEGORIES = [
  "Unusual water colour",
  "Unusual smell",
  "Visible particles",
  "Water supply concerns",
  "Other environmental concerns",
];

export const REPORT_STATUSES = ["submitted", "under_review", "resolved"];
export const ALERT_STATUSES = ["active", "acknowledged", "resolved"];
export const DEVICE_STATUSES = ["online", "offline", "inactive"];

export const SingleReadingSchema = z.object({
  turbidity_ntu: z.number().finite(),
  tds_ppm: z.number().finite(),
  recorded_at: z.string().datetime({ offset: true }).optional(),
});

export const IngestPayloadSchema = z.object({
  device_id: z.string().trim().min(2).max(64).optional(),
  readings: z.array(SingleReadingSchema).min(1).max(100).optional(),
  turbidity_ntu: z.number().finite().optional(),
  tds_ppm: z.number().finite().optional(),
  recorded_at: z.string().datetime({ offset: true }).optional(),
});

export const GovSyncRequestSchema = z.object({
  offset: z.number().int().nonnegative().default(0),
  resource_id: z.string().trim().min(3).max(120),
  source_agency: z.string().trim().min(2).max(120).default("data.gov.in"),
  limit: z.number().int().min(1).max(200).default(50),
  offset: z.number().int().min(0).max(1000000).default(0),
  state_filter: z.string().trim().max(100).optional(),
  district_filter: z.string().trim().max(100).optional(),
});

export const CommunityReportCreateSchema = z.object({
  submission_id: z.string().uuid().optional(),
  title: z.string().trim().min(4).max(120),
  description: z.string().trim().min(10).max(2000),
  area: z.string().trim().min(3).max(160),
  concern_date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Date must be YYYY-MM-DD"),
  category: z.enum(REPORT_CATEGORIES),
  image_path: z.string().max(300).nullable().optional(),
  image_mime: z.string().max(80).nullable().optional(),
  language_code: z.enum(["en", "kn", "hi"]).default("en"),
});

export const CommunityReportUpdateSchema = z.object({
  publicly_approved: z.boolean().optional(),
  id: z.string().min(1),
  status: z.enum(REPORT_STATUSES),
  review_notes: z.string().trim().max(1000).optional(),
  publicly_approved: z.boolean().optional(),
});

export const LabRecordCreateSchema = z.object({
  parameter: z.string().trim().min(2).max(120),
  result_value: z.string().trim().min(1).max(60),
  unit: z.string().trim().min(1).max(30),
  tested_at: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Date must be YYYY-MM-DD"),
  lab_name: z.string().trim().min(2).max(160),
  reference_info: z.string().trim().max(500).optional(),
  document_path: z.string().max(300).nullable().optional(),
  document_mime: z.string().max(80).nullable().optional(),
});

export const LabRecordVerifySchema = z.object({
  id: z.string().min(1),
  verified: z.boolean(),
});

export const DeviceCreateSchema = z.object({
  device_id: z
    .string()
    .trim()
    .regex(/^[A-Za-z0-9_-]{3,40}$/, "Device ID must be 3-40 alphanumeric, dash, or underscore characters"),
  name: z.string().trim().min(3).max(120),
  location: z.string().trim().min(3).max(160),
  firmware_version: z.string().trim().min(1).max(40).default("v1.0.0"),
  calibration_turbidity_offset: z.number().finite().min(-50).max(50).default(0),
  calibration_tds_offset: z.number().finite().min(-500).max(500).default(0),
  heartbeat_timeout_sec: z.number().int().min(30).max(86400).default(300),
});

export const DeviceUpdateSchema = z.object({
  device_id: z.string().min(1),
  status: z.enum(DEVICE_STATUSES).optional(),
  rotate_key: z.boolean().optional(),
  calibration_turbidity_offset: z.number().finite().min(-50).max(50).optional(),
  calibration_tds_offset: z.number().finite().min(-500).max(500).optional(),
  heartbeat_timeout_sec: z.number().int().min(30).max(86400).optional(),
});

export const ThresholdSettingsSchema = z.object({
  turbidity_warning_ntu: z.number().finite().positive().max(1000),
  turbidity_critical_ntu: z.number().finite().positive().max(3000),
  turbidity_spike_delta_ntu: z.number().finite().positive().max(1000),
  tds_warning_ppm: z.number().finite().positive().max(4000),
  tds_critical_ppm: z.number().finite().positive().max(5000),
  tds_spike_delta_ppm: z.number().finite().positive().max(2000),
  alert_cooldown_sec: z.number().int().min(0).max(86400),
  default_heartbeat_timeout_sec: z.number().int().min(30).max(86400),
});

export const AlertUpdateSchema = z.object({
  id: z.string().min(1),
  status: z.enum(ALERT_STATUSES),
  publicly_approved: z.boolean().optional(),
});
