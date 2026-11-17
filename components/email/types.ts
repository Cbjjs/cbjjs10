export type EmailSuppressionReason = 'UNSUBSCRIBE' | 'BOUNCE' | 'COMPLAINT' | 'MANUAL';

export interface EmailTemplate {
  id: string;
  name: string;
  subject: string;
  bodyHtml: string;
  createdBy: string | null;
  updatedBy: string | null;
  createdAt: string;
  updatedAt: string;
}

export type EmailCampaignStatus = 'SCHEDULED' | 'RUNNING' | 'PAUSED' | 'COMPLETED' | 'FAILED' | 'CANCELLED';

export interface EmailAudienceFilter {
  roles: ('STUDENT' | 'PROFESSOR')[];
  belts: string[];
  academyIds: string[];
  academyStatuses: ('PENDING' | 'APPROVED' | 'REJECTED')[];
  paymentStatuses: ('PENDING' | 'PAID' | 'OVERDUE')[];
  federationApproved: 'ANY' | 'YES' | 'NO';
  onboardingComplete: 'ANY' | 'YES' | 'NO';
  ageMin: number | null;
  ageMax: number | null;
  registeredFrom: string | null;
  registeredTo: string | null;
}

export interface EmailCampaign {
  id: string;
  templateId: string | null;
  templateName: string;
  subject: string;
  audienceSummary: string;
  totalRecipients: number;
  sentCount: number;
  failedCount: number;
  suppressedCount: number;
  status: EmailCampaignStatus;
  scheduledAt: string;
  createdAt: string;
  batchSize: number | null;
  dailyLimit: number | null;
  lastError: string | null;
  startedAt: string | null;
  finishedAt: string | null;
}
