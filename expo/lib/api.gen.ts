// lovable-skill: expo-backend-api@14. Generated from src/routes/api/public/ by `bun run gen:api`; do not edit.
import { api, setTokenProvider } from "./lovable-api";
import { getAccessToken } from "./api-auth";

export { ApiError } from "./lovable-api";

setTokenProvider(getAccessToken);

export interface AnalyzeScheduleImageInput {
  id: string;
}
export interface AnalyzeScheduleImageOutput {
  employees: {
    name: string;
    identifier: string | null;
    days: {
      date: string;
      code: string;
      confidence: number | null;
    }[];
  }[];
  knownCodes: {
    code: string;
    start: string;
    end: string;
  }[];
}
/** Reads the people and their shift codes from an uploaded schedule; a schedule already read is not read again. */
export function analyzeScheduleImage(input: AnalyzeScheduleImageInput): Promise<AnalyzeScheduleImageOutput> {
  const { id, ...rest } = input;
  return api.post<AnalyzeScheduleImageOutput>(`/api/public/schedule-images/${encodeURIComponent(String(id))}/analysis`, rest);
}

export interface ConfirmScheduleInput {
  id: string;
  employeeName: string;
  /**
   * @minItems 1
   * @maxItems 120
   */
  days: {
    date: string;
    code: string;
    confidence: number | null;
    off: boolean;
  }[];
  /**
   * @maxItems 60
   */
  codeTimes: {
    code: string;
    start: string;
    end: string;
  }[];
}
export interface ConfirmScheduleOutput {
  shifts: number;
  daysOff: number;
}
/** Saves the reviewed days of one person's row as the signed-in person's shifts. */
export function confirmSchedule(input: ConfirmScheduleInput): Promise<ConfirmScheduleOutput> {
  const { id, ...rest } = input;
  return api.post<ConfirmScheduleOutput>(`/api/public/schedule-images/${encodeURIComponent(String(id))}/confirm`, rest);
}

export interface CreateScheduleUploadInput {
  filename: string;
  contentType: "image/jpeg" | "image/png" | "image/heic" | "image/heif" | "application/pdf";
  size: number;
}
export interface CreateScheduleUploadOutput {
  path: string;
  uploadUrl: string;
}
/** A one-time address the phone sends a schedule photo or PDF to, inside the person's own folder. */
export function createScheduleUpload(input: CreateScheduleUploadInput): Promise<CreateScheduleUploadOutput> {
  return api.post<CreateScheduleUploadOutput>(`/api/public/schedule-uploads`, input);
}

export interface DeleteShiftInput {
  id: string;
}
export interface DeleteShiftOutput {
  id: string;
}
/** Removes one of the person's shifts; its reminders go with it. */
export function deleteShift(input: DeleteShiftInput): Promise<DeleteShiftOutput> {
  const { id, ...rest } = input;
  return api.delete<DeleteShiftOutput>(`/api/public/shifts/${encodeURIComponent(String(id))}` + "?input=" + encodeURIComponent(JSON.stringify(rest)));
}

export interface ListShiftsOutput {
  shifts: {
    id: string;
    start: string;
    end: string;
    label: string | null;
  }[];
}
/** The signed-in person's working shifts from yesterday on; days off are left out. */
export function listShifts(): Promise<ListShiftsOutput> {
  return api.get<ListShiftsOutput>(`/api/public/shifts`);
}

export interface RegisterScheduleImageInput {
  path: string;
  filename: string;
}
export interface RegisterScheduleImageOutput {
  imageId: string;
}
/** Records an uploaded schedule file on the person's draft schedule. */
export function registerScheduleImage(input: RegisterScheduleImageInput): Promise<RegisterScheduleImageOutput> {
  return api.post<RegisterScheduleImageOutput>(`/api/public/schedule-images`, input);
}
