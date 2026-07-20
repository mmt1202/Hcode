// GENERATED CODE! DO NOT MODIFY BY HAND!

import type { HcodeCollaborationApproval } from "./HcodeCollaborationApproval";
import type { HcodeCollaborationAuditEvent } from "./HcodeCollaborationAuditEvent";
import type { HcodeCollaborationMember } from "./HcodeCollaborationMember";
import type { HcodeCollaborationRejection } from "./HcodeCollaborationRejection";
import type { HcodeCollaborationRemoteTask } from "./HcodeCollaborationRemoteTask";
import type { HcodeCollaborationTeam } from "./HcodeCollaborationTeam";

export type HcodeCollaborationReadResponse = { available: boolean, rejection: HcodeCollaborationRejection | null, team: HcodeCollaborationTeam | null, members: Array<HcodeCollaborationMember>, remoteTasks: Array<HcodeCollaborationRemoteTask>, approvals: Array<HcodeCollaborationApproval>, audit: Array<HcodeCollaborationAuditEvent>, };
