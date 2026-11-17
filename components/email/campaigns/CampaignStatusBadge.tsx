import React from 'react';
import { Badge } from '../../ui';
import { EmailCampaignStatus } from '../types';
import { describeCampaignStatus } from '../../../utils/emailAudience';

interface CampaignStatusBadgeProps {
  status: EmailCampaignStatus;
}

const toneByVariant = {
  azul: 'info',
  verde: 'success',
  laranja: 'warning',
  roxo: 'purple',
  cinza: 'neutral',
  vermelho: 'danger',
} as const;

export const CampaignStatusBadge: React.FC<CampaignStatusBadgeProps> = ({ status }) => {
  const description = describeCampaignStatus(status);
  return <Badge tone={toneByVariant[description.variant]} className="whitespace-nowrap">{description.label}</Badge>;
};
