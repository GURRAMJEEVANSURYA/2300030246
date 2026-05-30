import React from 'react';
import { Box, Card, CardContent, Grid, Typography, Skeleton } from '@mui/material';
import {
  Notifications as NotificationsIcon,
  Star as PlacementIcon,
  Description as ResultIcon,
  Event as EventIcon,
  MarkEmailUnread as UnreadIcon
} from '@mui/icons-material';

export default function StatsCards({ stats = {}, loading = false }) {
  const cardData = [
    {
      title: 'Total Alerts',
      value: stats.total || 0,
      icon: <NotificationsIcon sx={{ color: '#6366f1', fontSize: 32 }} />,
      color: '#6366f1',
      bgGradient: 'linear-gradient(135deg, rgba(99, 102, 241, 0.05) 0%, rgba(99, 102, 241, 0.02) 100%)',
    },
    {
      title: 'Placements',
      value: stats.placements || 0,
      icon: <PlacementIcon sx={{ color: '#f59e0b', fontSize: 32 }} />,
      color: '#f59e0b',
      bgGradient: 'linear-gradient(135deg, rgba(245, 158, 11, 0.05) 0%, rgba(245, 158, 11, 0.02) 100%)',
    },
    {
      title: 'Results',
      value: stats.results || 0,
      icon: <ResultIcon sx={{ color: '#10b981', fontSize: 32 }} />,
      color: '#10b981',
      bgGradient: 'linear-gradient(135deg, rgba(16, 185, 129, 0.05) 0%, rgba(16, 185, 129, 0.02) 100%)',
    },
    {
      title: 'Events',
      value: stats.events || 0,
      icon: <EventIcon sx={{ color: '#3b82f6', fontSize: 32 }} />,
      color: '#3b82f6',
      bgGradient: 'linear-gradient(135deg, rgba(59, 130, 246, 0.05) 0%, rgba(59, 130, 246, 0.02) 100%)',
    },
    {
      title: 'Unread',
      value: stats.unread || 0,
      icon: <UnreadIcon sx={{ color: '#ef4444', fontSize: 32 }} />,
      color: '#ef4444',
      bgGradient: 'linear-gradient(135deg, rgba(239, 68, 68, 0.05) 0%, rgba(239, 68, 68, 0.02) 100%)',
    },
  ];

  return (
    <Grid container spacing={2} sx={{ mb: 4 }}>
      {cardData.map((card, i) => (
        <Grid key={i} size={{ xs: 6, sm: 4, md: 2.4 }}>
          <Card
            sx={{
              height: '100%',
              background: card.bgGradient,
              position: 'relative',
              overflow: 'hidden',
              '&:hover': {
                transform: 'translateY(-3px)',
                boxShadow: '0 10px 15px -3px rgba(0, 0, 0, 0.05)',
              },
            }}
          >
            <CardContent sx={{ p: 2.5, '&:last-child': { pb: 2.5 } }}>
              <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 1.5 }}>
                <Typography variant="body2" fontWeight={600} color="text.secondary">
                  {card.title}
                </Typography>
                {card.icon}
              </Box>
              
              {loading ? (
                <Skeleton width="60%" height={40} sx={{ mt: 1 }} />
              ) : (
                <Typography variant="h4" fontWeight={800} color="text.primary">
                  {card.value}
                </Typography>
              )}
            </CardContent>
          </Card>
        </Grid>
      ))}
    </Grid>
  );
}
