// Cloud Functions entry point. Each export is one deployed function (docs/05-api.md).
export { votePoll } from './polls.js';
export { requestOtp, verifyOtp } from './otp.js';
export {
  fileComplaint, assignComplaint, updateComplaint, rejectComplaint, reopenComplaint, addComplaintNote, deleteComplaint,
} from './complaints.js';
export { openBox, closeBox, autoCloseBox } from './box.js';
export { upsertMember, setMemberActive, deleteMember, transferPradhan } from './members.js';
export { registerDevice } from './devices.js';
export {
  onNoticeWritten, onSchemesWritten, onContactsWritten, onTeamWritten, onWorksWritten, onGalleryWritten,
  onPollsWritten, onServicesWritten, onLinksWritten, onBudgetsWritten, onWardsWritten,
} from './triggers.js';
export { dailyCleanup } from './cleanup.js';
export { complaintReport } from './reports.js';
export { saveFamily, getFamily, deleteFamily, setFollowUp } from './families.js';
