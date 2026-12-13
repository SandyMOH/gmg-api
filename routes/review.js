const express = require("express");
const router = express.Router();
const { requireReviewer } = require("../middleware/reviewerAuth");
const { getSubmission, updateSubmissionStatus, resetSubmission, withLock } = require("../lib/db");
const { sendRejectionEmail, sendErrorAlert, submissionAlertData } = require("../lib/emailSender");
const { approveSubmission, reviewLockName, LOCK_TIMEOUT_SECONDS } = require("../lib/approval");
const { buildApplyLink } = require("../lib/applyLink");


// ============================================
// POST /api/review/approve
// Also finishes an earlier approval that didn't complete (e.g. the email failed)
// ============================================
router.post("/:submissionId/approve", requireReviewer, async (req, res) => {
  const { submissionId } = req.params;
  try {
    const result = await approveSubmission(submissionId, req.body?.reviewerNotes);
    if (!result.ok) return res.status(result.status).json({ error: result.error, ok: false });

    return res.json({
      message: result.complete ? "Application approved" : "Application approved, but some steps failed. Approve again to retry them.",
      submissionId,
      status: "approved",
      ...result,
    });
  } catch (error) {
    console.error("Approve error:", error);
    await sendErrorAlert("Approve Application", `Approval failed: ${error.message}`, { submissionId });
    return res.status(500).json({ error: "Failed to process approval", ok: false });
  }
});

// ============================================
// POST /api/review/reject
// ============================================
router.post("/:submissionId/reject", requireReviewer, (req, res) =>
  withLock(reviewLockName(req.params.submissionId), LOCK_TIMEOUT_SECONDS, () => reject(req, res)).catch(async (error) => {
    console.error("Reject error:", error);
    if (!res.headersSent) res.status(500).json({ error: "Failed to process rejection" });
  })
);

async function reject(req, res) {
  const { submissionId } = req.params;
  let submission = null;
  try {
    const { reviewerNotes } = req.body;

    if (!submissionId) {
      return res.status(400).json({ error: "submissionId is required" });
    }

    submission = await getSubmission(submissionId);
    if (!submission) return res.status(404).json({ error: "Submission not found" });
    if (submission.status !== "submitted") {
      return res.status(400).json({ error: `Cannot review — current status is "${submission.status}"` });
    }

    // 1. Update status to rejected (keeps reviewer_notes for record)
    await updateSubmissionStatus(submissionId, "rejected", reviewerNotes);

    // 2. Reset the submission — clears files, generates new unique_code
    const newUniqueCode = await resetSubmission(submissionId);

    // 3. Build new apply link
    const newApplyLink = buildApplyLink(newUniqueCode, submission.course_code);

    // 4. Send rejection email to applicant with new submit link
    try {
      await sendRejectionEmail({
        name: submission.name,
        email: submission.email,
        reviewerNotes: reviewerNotes || "",
        newApplyLink,
        courseCode: submission.course_code,
      });
      console.log("[EMAIL] Sent rejection email to:", submission.email);
    } catch (emailError) {
      console.error("[EMAIL] Failed to send rejection email:", emailError.message);
      await sendErrorAlert(
        "Send Rejection Email",
        `Application was rejected but the applicant was NOT emailed their resubmission link (${newApplyLink}): ${emailError.message}`,
        submissionAlertData(submission, { status: "rejected" })
      );
    }

    return res.json({
      message: "Application rejected — resubmission link sent",
      submissionId,
      status: "pending", // Resetting to pending based on your original logic
      ok: true,
      newUniqueCode,
    });

  } catch (error) {
    console.error("Reject error:", error);
    await sendErrorAlert(
      'Reject Application',
      `Rejection failed: ${error.message}`,
      submissionAlertData(submission, { submissionId })
    );
    return res.status(500).json({ error: "Failed to process rejection" });
  }
}

module.exports = router;