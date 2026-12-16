import { sendEnquiryNotifications } from "@/lib/enquiry-notifications";

export interface SyncEnquiry {
  enquiryNumber: number;
  studentName: string;
  phone: string;
  serviceRequired: string;
  createdAt: Date | string;
}

const MAX_ATTEMPTS = 3;
const RETRY_DELAYS = [1000, 3000];

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export async function syncEnquiryWithRetry(
  enquiry: SyncEnquiry,
): Promise<boolean> {
  for (let attempt = 1; attempt <= MAX_ATTEMPTS; attempt++) {
    try {
      console.info("[Enquiry Sync] Starting", {
        enquiryNumber: enquiry.enquiryNumber,
        attempt,
      });

      const result = await sendEnquiryNotifications(enquiry);

      if (
        result.success !== true ||
        result.sheetSaved !== true ||
        Number(result.enquiryNumber) !== enquiry.enquiryNumber
      ) {
        throw new Error("Google Sheet synchronization not confirmed");
      }

      console.info("[Enquiry Sync] Successful", {
        enquiryNumber: enquiry.enquiryNumber,
        attempt,
        sheetSaved: result.sheetSaved,
        emailSent: result.emailSent,
      });

      return true;
    } catch (error) {
      console.error("[Enquiry Sync] Failed", {
        enquiryNumber: enquiry.enquiryNumber,
        attempt,
        error: error instanceof Error ? error.message : String(error),
      });

      if (attempt < MAX_ATTEMPTS) {
        await sleep(RETRY_DELAYS[attempt - 1]);
      }
    }
  }

  console.error("[Enquiry Sync] Recovery required", {
    enquiryNumber: enquiry.enquiryNumber,
  });

  return false;
}
