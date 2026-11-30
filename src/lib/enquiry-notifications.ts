// src\lib\enquiry-notifications.ts
interface EnquiryNotification {
  enquiryNumber: number;
  studentName: string;
  phone: string;
  serviceRequired: string;
  createdAt: Date | string;
}

// Keep these values server-side only.
const GOOGLE_APPS_SCRIPT_URL =
  "https://script.google.com/macros/s/AKfycbxEPKuYC8XbW-Zlpvfjk0JDqDrxsQ2oU3NaupYU4-bUHPyHtFrpE4NhdiKnfS2UgOcE6Q/exec";

const GOOGLE_APPS_SCRIPT_SECRET = "VSourceEnquiryWebhook_2026!K8mQ9xP2zR5vL7nB";

export async function sendEnquiryNotifications(enquiry: EnquiryNotification) {
  if (
    !GOOGLE_APPS_SCRIPT_URL.startsWith(
      "https://script.google.com/macros/s/AKfycbxEPKuYC8XbW-Zlpvfjk0JDqDrxsQ2oU3NaupYU4-bUHPyHtFrpE4NhdiKnfS2UgOcE6Q/exec",
    )
  ) {
    throw new Error("Google Apps Script URL is not configured.");
  }

  const response = await fetch(GOOGLE_APPS_SCRIPT_URL, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      token: GOOGLE_APPS_SCRIPT_SECRET,
      enquiry: {
        enquiryNumber: enquiry.enquiryNumber,
        studentName: enquiry.studentName,
        phone: enquiry.phone,
        serviceRequired: enquiry.serviceRequired,
        createdAt: new Date(enquiry.createdAt).toISOString(),
      },
    }),
    cache: "no-store",
    redirect: "follow",
    signal: AbortSignal.timeout(25000),
  });

  if (!response.ok) {
    throw new Error(`Google Apps Script failed: HTTP ${response.status}`);
  }

  const result = await response.json();

  if (!result.success) {
    throw new Error(result.error || "Enquiry notification failed.");
  }

  console.info("Google Sheets sync:", result.sheetSaved);
  console.info("Email notification:", result.emailSent);

  return result;
}
